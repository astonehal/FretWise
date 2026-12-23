import { expect, test as base, type Locator, type Page } from '@playwright/test';

// Every test fails on console errors and uncaught page errors.
const test = base.extend<{ failOnErrors: void }>({
  failOnErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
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

const brandLink = (page: Page) => page.getByRole('link', { name: 'FretWise', exact: true });

const fontWeight = (link: Locator) =>
  link.evaluate((element) => Number(getComputedStyle(element).fontWeight));
const background = (link: Locator) =>
  link.evaluate((element) => getComputedStyle(element).backgroundColor);

/** The address, the view heading and the marked link (attribute and look) all agree. */
async function expectView(page: Page, path: string, heading: string, current: string | null) {
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading);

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

async function tabTo(page: Page, link: Locator) {
  // The page has at most four links, so this is enough presses to reach any of them.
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
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['FretWise']);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle('FretWise');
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
    for (const target of ['svg', 'text=FretWise']) {
      await page.goto(path);
      await page.evaluate(() => document.body.setAttribute('data-same-page', ''));

      await brandLink(page).locator(target).click();

      await expectView(page, '/library', 'Library', 'Library');
      await expect(page.locator('body')).toHaveAttribute('data-same-page', '');
    }
  });
}
