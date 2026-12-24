import { expect, test as base, type Locator, type Page } from '@playwright/test';

// Every test fails on console errors and uncaught page errors, including those in new tabs.
const test = base.extend<{ failOnErrors: void }>({
  failOnErrors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      context.on('weberror', (webError) => errors.push(webError.error().message));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const LABELS = ['Library', 'Practice', 'Review'];
const NOT_FOUND = 'Page not found';
const VIEWS = [
  { path: '/library', heading: 'Library', current: 'Library' },
  { path: '/practice', heading: 'Practice', current: 'Practice' },
  { path: '/review', heading: 'Review', current: 'Review' },
  { path: '/nope', heading: NOT_FOUND, current: null },
  { path: '/library/nope', heading: NOT_FOUND, current: null },
];

const mainNav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
// Exact, so that "Library" does not also match "Go to the Library".
const navLink = (page: Page, name: string) =>
  mainNav(page).getByRole('link', { name, exact: true });
const notFoundLink = (page: Page) =>
  page.getByRole('link', { name: 'Go to the Library', exact: true });

const brandLink = (page: Page) => page.getByRole('link', { name: 'OffTab', exact: true });

const fontWeight = (link: Locator) =>
  link.evaluate((element) => Number(getComputedStyle(element).fontWeight));
const background = (link: Locator) =>
  link.evaluate((element) => getComputedStyle(element).backgroundColor);

/** The address, the view heading and the marked link (attribute and look) all agree. */
async function expectView(page: Page, path: string, heading: string, current: string | null) {
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading);
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();

  const marked = mainNav(page).locator('[aria-current]');
  await expect(marked).toHaveCount(current ? 1 : 0);
  if (current) {
    await expect(navLink(page, current)).toHaveAttribute('aria-current', 'page');
  }

  // Moved off the nav, so no link is compared in its hover style.
  await page.mouse.move(0, 0);
  const others = LABELS.filter((label) => label !== current).map((label) => navLink(page, label));
  // Polled because the background fades between links.
  await expect(async () => {
    const otherWeights = await Promise.all(others.map(fontWeight));
    const otherBackgrounds = await Promise.all(others.map(background));
    expect(new Set(otherWeights).size).toBe(1);
    expect(new Set(otherBackgrounds).size).toBe(1);
    if (current) {
      expect(await fontWeight(navLink(page, current))).toBeGreaterThan(otherWeights[0]);
      expect(await background(navLink(page, current))).not.toBe(otherBackgrounds[0]);
    }
  }).toPass();
}

// The page can finish loading before React has drawn it, and a Tab pressed then goes nowhere.
const appRendered = (page: Page) => expect(brandLink(page)).toBeVisible();

async function tabTo(page: Page, link: Locator) {
  await appRendered(page);
  // The not-found view has the most links, five: the logo, three nav links and "Go to the
  // Library". So from the top of the page five presses reach any of them.
  for (let press = 0; press < 5; press += 1) {
    await page.keyboard.press('Tab');
    if (await link.evaluate((element) => element === document.activeElement)) break;
  }
  await expect(link).toBeFocused();
}

for (const { path, heading, current } of VIEWS) {
  test(`issue 2 AC1 AC9: ${path} has the shared layout, heading and title`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByRole('navigation')).toHaveCount(1);
    await expect(mainNav(page).getByRole('link')).toHaveText(LABELS);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['OffTab']);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle('OffTab');

    // The navigation is above the view's content.
    const nav = await mainNav(page).boundingBox();
    const content = await page.getByRole('main').boundingBox();
    expect(nav!.y + nav!.height).toBeLessThanOrEqual(content!.y);
  });

  test(`issue 2 AC2 AC6: ${path} opens directly and survives a reload`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expectView(page, path, heading, current);

    await page.reload({ waitUntil: 'networkidle' });
    await expectView(page, path, heading, current);
  });
}

test('issue 2 AC3: clicking each nav link shows its view and marks it', async ({ page }) => {
  await page.goto('/nope');
  await expectView(page, '/nope', NOT_FOUND, null);

  for (const label of ['Practice', 'Review', 'Library']) {
    await navLink(page, label).click();
    await expectView(page, `/${label.toLowerCase()}`, label, label);
  }
});

for (const [start, label] of [
  ['/library', 'Practice'],
  ['/library', 'Review'],
  ['/review', 'Library'],
]) {
  test(`issue 2 AC3: Enter on the focused ${label} link opens it`, async ({ page }) => {
    await page.goto(start);
    await tabTo(page, navLink(page, label));
    await page.keyboard.press('Enter');

    await expectView(page, `/${label.toLowerCase()}`, label, label);
  });
}

for (const path of ['/nope', '/library/nope']) {
  test(`issue 2 AC4: ${path} is kept as typed and its links work`, async ({ page }) => {
    await page.goto(path);
    await expectView(page, path, NOT_FOUND, null);

    await notFoundLink(page).click();
    await expectView(page, '/library', 'Library', 'Library');

    await page.goto(path);
    await navLink(page, 'Practice').click();
    await expectView(page, '/practice', 'Practice', 'Practice');
  });
}

test('issue 2 AC5: / becomes /library and one Back leaves the app', async ({ page }) => {
  expect(page.url()).toBe('about:blank');
  await page.goto('/');
  await expectView(page, '/library', 'Library', 'Library');

  await page.goBack();

  await expect(page).toHaveURL('about:blank');
});

test('issue 2 AC7: Back and Forward match view, address and marked link', async ({ page }) => {
  await page.goto('/nope');
  await navLink(page, 'Practice').click();
  await navLink(page, 'Review').click();
  await navLink(page, 'Library').click();
  await expectView(page, '/library', 'Library', 'Library');

  await page.goBack();
  await expectView(page, '/review', 'Review', 'Review');
  await page.goBack();
  await expectView(page, '/practice', 'Practice', 'Practice');
  await page.goBack();
  await expectView(page, '/nope', NOT_FOUND, null);
  await page.goForward();
  await expectView(page, '/practice', 'Practice', 'Practice');
  await page.goForward();
  await expectView(page, '/review', 'Review', 'Review');
});

test('issue 2 AC8: the nav and not-found links do not reload the page', async ({ page }) => {
  await page.goto('/nope');
  await page.evaluate(() => Object.assign(window, { marker: 'same document' }));
  const marker = () => page.evaluate(() => (window as { marker?: string }).marker);

  await notFoundLink(page).click();
  await expectView(page, '/library', 'Library', 'Library');
  for (const label of ['Practice', 'Review', 'Library']) {
    await navLink(page, label).click();
    await expectView(page, `/${label.toLowerCase()}`, label, label);
  }
  expect(await marker()).toBe('same document');

  // Positive control: a reload does lose the marker.
  await page.reload();
  expect(await marker()).toBeUndefined();
});

test('issue 2 AC10: a link focused by keyboard has a visible outline', async ({ page }) => {
  await page.goto('/library');
  await appRendered(page);
  const outline = (link: Locator) =>
    link.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
    });

  // The logo link comes first in the tab order.
  await page.keyboard.press('Tab');
  await expect(brandLink(page)).toBeFocused();
  expect((await outline(brandLink(page))).style).toBe('solid');

  for (const label of LABELS) {
    const link = navLink(page, label);
    expect((await outline(link)).style).toBe('none');

    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();

    const focused = await outline(link);
    expect(focused.style).toBe('solid');
    expect(focused.width).toBeGreaterThanOrEqual(2);
  }
});

test('issue 2 AC10: no view scrolls sideways at 1024 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

  for (const { path, heading } of VIEWS) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading);
    expect(await overflow()).toBe(0);
  }

  // Positive control: the measure does notice content that is too wide.
  await page.evaluate(() => {
    document.querySelector('main')!.style.minWidth = '2000px';
  });
  expect(await overflow()).toBeGreaterThan(0);
});

for (const path of ['/practice', '/review', '/nope']) {
  test(`issue 2 AC11: the logo and name on ${path} go to the Library`, async ({ page }) => {
    for (const target of ['svg', 'text=OffTab']) {
      await page.goto(path);
      await page.evaluate(() => document.body.setAttribute('data-same-page', ''));

      await brandLink(page).locator(target).click();

      await expectView(page, '/library', 'Library', 'Library');
      await expect(page.locator('body')).toHaveAttribute('data-same-page', '');
    }
  });
}

/** Leaves a value that only survives while the same document is loaded. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { marker: 'kept' }));
const readMark = (page: Page) => page.evaluate(() => (window as { marker?: string }).marker);

for (const path of ['/nope', '/library/nope']) {
  test(`issue 2 AC4: every nav link works directly from ${path}`, async ({ page }) => {
    for (const label of LABELS) {
      await page.goto(path);
      await navLink(page, label).click();
      await expectView(page, `/${label.toLowerCase()}`, label, label);
    }
  });
}

test('issue 2 AC8: links activated with Enter do not reload the page', async ({ page }) => {
  await page.goto('/nope');
  await mark(page);

  await tabTo(page, notFoundLink(page));
  await page.keyboard.press('Enter');
  await expectView(page, '/library', 'Library', 'Library');
  // The activated link is gone, so the new view's heading takes the focus (AC12).
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused();

  // Keyboard only from here: back from the heading to the nav, then between its links.
  for (const { label, keys } of [
    { label: 'Practice', keys: ['Shift+Tab', 'Shift+Tab'] },
    { label: 'Review', keys: ['Tab'] },
    { label: 'Library', keys: ['Shift+Tab', 'Shift+Tab'] },
  ]) {
    for (const key of keys) await page.keyboard.press(key);
    await expect(navLink(page, label)).toBeFocused();
    await page.keyboard.press('Enter');
    await expectView(page, `/${label.toLowerCase()}`, label, label);
    // The link is still on the page, so it keeps the focus.
    await expect(navLink(page, label)).toBeFocused();
  }

  expect(await readMark(page)).toBe('kept');
});

const NEW_TAB_CLICKS = [
  { name: 'Ctrl-click', options: { modifiers: ['Control' as const] } },
  { name: 'Shift-click', options: { modifiers: ['Shift' as const] } },
  { name: 'middle click', options: { button: 'middle' as const } },
];

for (const { name, options } of NEW_TAB_CLICKS) {
  test(`issue 2 AC3: ${name} on a link opens it elsewhere and leaves this view`, async ({
    page,
    context,
  }) => {
    for (const { start, link, path, heading } of [
      {
        start: '/library',
        link: navLink(page, 'Practice'),
        path: '/practice',
        heading: 'Practice',
      },
      { start: '/review', link: brandLink(page), path: '/library', heading: 'Library' },
      { start: '/nope', link: notFoundLink(page), path: '/library', heading: 'Library' },
    ]) {
      await page.goto(start);
      const before = await page.getByRole('heading', { level: 2 }).textContent();

      const [opened] = await Promise.all([context.waitForEvent('page'), link.click(options)]);
      await expect(opened).toHaveURL(path);
      await expect(opened.getByRole('heading', { level: 2 })).toHaveText(heading);

      await expect(page).toHaveURL(start);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(before!);
      await opened.close();
    }
  });
}

test('issue 2 AC9: the heading and title stay through links, Back and Forward', async ({
  page,
}) => {
  await page.goto('/nope');
  const steps = [
    () => notFoundLink(page).click(),
    () => navLink(page, 'Practice').click(),
    () => navLink(page, 'Review').click(),
    () => brandLink(page).click(),
    () => page.goBack(),
    () => page.goBack(),
    () => page.goForward(),
  ];
  const headings = ['Library', 'Practice', 'Review', 'Library', 'Review', 'Practice', 'Review'];

  for (const [index, step] of steps.entries()) {
    await step();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(headings[index]);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['OffTab']);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle('OffTab');
  }
});

test('issue 2 AC10: all four views share one designed header, navigation and panel', async ({
  page,
}) => {
  const styleOf = (target: Locator) =>
    target.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        font: style.fontFamily,
        colour: style.backgroundColor,
        image: style.backgroundImage,
        borderWidth: style.borderBottomWidth,
        borderColour: style.borderBottomColor,
        radius: style.borderTopLeftRadius,
        shadow: style.boxShadow,
      };
    });
  const designs = [];

  for (const { path, heading } of VIEWS) {
    await page.goto(path);
    const header = page.getByRole('banner');
    // The panel has no role of its own: it is what wraps the content inside main.
    const panel = page.getByRole('main').locator(':scope > *');
    await expect(panel).toHaveCount(1);
    await expect(panel.getByRole('heading', { level: 2 })).toHaveText(heading);
    await expect(header.getByRole('navigation', { name: 'Main' })).toBeVisible();

    // The brand mark is decorative, so it has no role to query by.
    const brandMark = brandLink(page).locator('svg');
    await expect(brandMark).toBeVisible();
    const size = await brandMark.boundingBox();
    expect(size!.width).toBeGreaterThanOrEqual(24);
    expect(size!.width).toBeLessThanOrEqual(64);

    designs.push({
      body: await styleOf(page.locator('body')),
      header: await styleOf(header),
      nav: await styleOf(mainNav(page)),
      panel: await styleOf(panel),
    });
  }

  const [first, ...rest] = designs;
  for (const design of rest) expect(design).toEqual(first);
  // Designed, not the browser's defaults: each part is drawn.
  expect(first.header.borderWidth).not.toBe('0px');
  expect(first.nav.radius).not.toBe('0px');
  expect(first.panel.radius).not.toBe('0px');
  expect(first.panel.borderWidth).not.toBe('0px');
  expect(first.panel.image).not.toBe('none');
});

for (const { path } of VIEWS) {
  test(`issue 2 AC10: keyboard focus on each link of ${path} can be seen`, async ({ page }) => {
    // An empty listing: what other specs put in the track folder must not add links here.
    await page.route('**/api/tracks*', (route) =>
      route.fulfill({
        json: { status: 'ok', root: 'tracks', folder: '', folders: [], files: [] },
      }),
    );
    await page.goto(path);
    await appRendered(page);
    const links = page.getByRole('link');
    const count = await links.count();
    // Logo and three nav links, plus the Library link on the not-found and Practice views.
    expect(count).toBe(path.endsWith('nope') || path === '/practice' ? 5 : 4);

    for (let index = 0; index < count; index += 1) {
      const link = links.nth(index);
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS('outline-style', 'solid');

      // Compare pixels, so an outline that is transparent, clipped or background-coloured fails.
      const box = (await link.boundingBox())!;
      const clip = {
        x: box.x - 8,
        y: box.y - 8,
        width: box.width + 16,
        height: box.height + 16,
      };
      const focused = await page.screenshot({ clip, animations: 'disabled' });
      await link.blur();
      const blurred = await page.screenshot({ clip, animations: 'disabled' });
      expect(focused.equals(blurred)).toBe(false);
      // Back to where it was, so the next Tab moves on.
      await link.focus();
    }
  });
}

test('issue 2 AC10: no view scrolls sideways on wider windows', async ({ page }) => {
  for (const width of [1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { path, heading } of VIEWS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    }
  }
});

for (const { path } of VIEWS) {
  test(`issue 2 AC11: the logo is never marked as the current page on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(brandLink(page)).toBeVisible();
    await expect(brandLink(page)).not.toHaveAttribute('aria-current');
    // No pill like the current nav link has.
    await expect(brandLink(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(brandLink(page)).toHaveCSS('background-image', 'none');
  });
}

for (const path of ['/practice', '/review', '/nope', '/library/nope']) {
  test(`issue 2 AC11: Enter on the logo link on ${path} goes to the Library`, async ({ page }) => {
    await page.goto(path);
    await mark(page);
    await tabTo(page, brandLink(page));
    await page.keyboard.press('Enter');

    await expectView(page, '/library', 'Library', 'Library');
    expect(await readMark(page)).toBe('kept');
  });
}

test('issue 2 AC11: the logo on /library stays there without reload or a new entry', async ({
  page,
}) => {
  await page.goto('/library');
  await mark(page);
  const entries = await page.evaluate(() => history.length);

  await brandLink(page).click();

  await expectView(page, '/library', 'Library', 'Library');
  expect(await readMark(page)).toBe('kept');
  expect(await page.evaluate(() => history.length)).toBe(entries);
});

for (const path of ['/nope', '/library/nope']) {
  test(`issue 2 AC12: Enter on the Library link on ${path} focuses the new heading`, async ({
    page,
  }) => {
    await page.goto(path);
    await appRendered(page);
    const heading = page.getByRole('heading', { level: 2 });
    // Positive control for the check below: nothing is focused on first load.
    await expect(heading).not.toBeFocused();

    await tabTo(page, notFoundLink(page));
    await page.keyboard.press('Enter');

    await expectView(page, '/library', 'Library', 'Library');
    await expect(heading).toBeFocused();
    // The heading is not a control, so it takes focus without drawing a ring.
    await expect(heading).toHaveCSS('outline-style', 'none');
  });
}
