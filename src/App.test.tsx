import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { navigate } from './components/navigation';

beforeEach(() => {
  history.replaceState(null, '', '/');
  // The Library asks for its listing; left unanswered, it stays loading.
  vi.stubGlobal('fetch', () => new Promise<Response>(() => {}));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderApp() {
  return render(<App />, { wrapper: StrictMode });
}

/** Pushes first, so no forward entries are left and history.length counts every new entry. */
function renderAt(pathname: string) {
  history.pushState(null, '', pathname);
  return renderApp();
}

function navLink(name: string) {
  return within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name });
}

function expectView(pathname: string, heading: string, current: string | null) {
  expect(location.pathname).toBe(pathname);
  expect(screen.queryByRole('heading', { level: 2, name: heading })).not.toBeNull();
  const marked = navLinks()
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);
  expect(marked).toEqual(current ? [current] : []);
}

function navLinks() {
  return within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link');
}

test('issue 1 AC7: the placeholder page shows the OffTab heading', () => {
  renderApp();

  expect(screen.queryByRole('heading', { level: 1, name: 'OffTab' })).not.toBeNull();
});

const routes = [
  ['/library', 'Library', 'Library'],
  ['/practice', 'Practice', 'Practice'],
  ['/review', 'Review', 'Review'],
  ['/nope', 'Page not found', null],
] as const;

test.each(routes)('issue 2 AC1: %s shows one main nav with the three links', (pathname) => {
  renderAt(pathname);

  expect(screen.queryAllByRole('navigation')).toHaveLength(1);
  expect(navLinks().map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Library', '/library'],
    ['Practice', '/practice'],
    ['Review', '/review'],
  ]);
});

test.each(routes)('issue 2 AC2: %s shows the "%s" heading', (pathname, heading) => {
  renderAt(pathname);

  expect(screen.queryByRole('heading', { level: 2, name: heading })).not.toBeNull();
});

test.each(routes)('issue 2 AC3: %s marks the matching nav link only', (pathname, _, current) => {
  renderAt(pathname);

  const marked = navLinks()
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);
  expect(marked).toEqual(current ? [current] : []);
});

test('issue 2 AC4: the not-found view links to the Library', () => {
  renderAt('/nope');

  const link = screen.queryByRole('link', { name: 'Go to the Library' });
  expect(link?.getAttribute('href')).toBe('/library');
  expect(location.pathname).toBe('/nope');
});

test.each(routes)('issue 2 AC9: %s has OffTab as the only level 1 heading', (pathname) => {
  renderAt(pathname);

  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings.map((heading) => heading.textContent)).toEqual(['OffTab']);
});

test('issue 2 AC3: activating each nav link shows its view and changes the address', () => {
  renderAt('/nope');

  fireEvent.click(navLink('Practice'));
  expectView('/practice', 'Practice', 'Practice');
  fireEvent.click(navLink('Review'));
  expectView('/review', 'Review', 'Review');
  fireEvent.click(navLink('Library'));
  expectView('/library', 'Library', 'Library');
});

test('issue 2 AC4: the not-found link opens the Library and keeps its button style', () => {
  renderAt('/library/nope');
  const link = screen.getByRole('link', { name: 'Go to the Library' });
  expect(link.className).toBe('button');

  fireEvent.click(link);

  expectView('/library', 'Library', 'Library');
});

test('issue 2 AC5: / is replaced by /library without a new history entry', () => {
  history.pushState(null, '', '/');
  const length = history.length;

  renderApp();

  expectView('/library', 'Library', 'Library');
  expect(history.length).toBe(length);
});

test('issue 2 AC7: Back and Forward change the view and the marked link', async () => {
  renderAt('/library');
  fireEvent.click(navLink('Practice'));
  fireEvent.click(navLink('Review'));

  history.back();
  await waitFor(() => expectView('/practice', 'Practice', 'Practice'));
  history.back();
  await waitFor(() => expectView('/library', 'Library', 'Library'));
  history.forward();
  await waitFor(() => expectView('/practice', 'Practice', 'Practice'));
});

test('issue 2 AC7: activating the current link adds no history entry', () => {
  renderAt('/practice');
  const length = history.length;

  fireEvent.click(navLink('Practice'));
  expect(history.length).toBe(length);

  // Positive control: another link does add one.
  fireEvent.click(navLink('Review'));
  expect(history.length).toBe(length + 1);
});

/** Clicks a link and reports whether the app took the click over from the browser. */
function clickIsIntercepted(link: HTMLElement, init: MouseEventInit) {
  let intercepted = false;
  const stopJsdomNavigation = (event: Event) => {
    intercepted = event.defaultPrevented;
    event.preventDefault();
  };
  window.addEventListener('click', stopJsdomNavigation);
  fireEvent.click(link, init);
  window.removeEventListener('click', stopJsdomNavigation);
  return intercepted;
}

test.each([
  ['ctrl', { ctrlKey: true }],
  ['shift', { shiftKey: true }],
  ['meta', { metaKey: true }],
  ['alt', { altKey: true }],
  ['middle button', { button: 1 }],
])('issue 2 AC8: a %s click on a link is left to the browser', (_, init) => {
  renderAt('/library');

  expect(clickIsIntercepted(navLink('Practice'), init)).toBe(false);
  expect(location.pathname).toBe('/library');

  // Positive control: the same link, plainly clicked, is taken over.
  expect(clickIsIntercepted(navLink('Practice'), {})).toBe(true);
  expect(location.pathname).toBe('/practice');
});

test('issue 2 AC8: a click something else has prevented is left alone', () => {
  renderAt('/library');
  const prevent = (event: Event) => event.preventDefault();

  document.addEventListener('click', prevent, { capture: true });
  fireEvent.click(navLink('Practice'));
  document.removeEventListener('click', prevent, { capture: true });
  expect(location.pathname).toBe('/library');

  // Positive control.
  fireEvent.click(navLink('Practice'));
  expect(location.pathname).toBe('/practice');
});

test('issue 2 AC7: unmounting removes the address listeners', () => {
  const added = vi.spyOn(window, 'addEventListener');
  const removed = vi.spyOn(window, 'removeEventListener');
  const watched = (calls: unknown[][]) =>
    calls.filter(([type]) => type === 'popstate' || type === 'offtab:navigate');

  const { unmount } = renderAt('/library');
  unmount();

  const listeners = watched(added.mock.calls);
  expect(new Set(listeners.map(([type]) => type))).toEqual(
    new Set(['popstate', 'offtab:navigate']),
  );
  // Each added listener is removed once. The view and the app both listen, and React does not
  // promise to clean them up in the order it set them up.
  const ids = new Map<unknown, number>();
  const tally = (calls: unknown[][]) =>
    calls
      .map(([type, fn]) => {
        if (!ids.has(fn)) ids.set(fn, ids.size);
        return `${String(type)} ${ids.get(fn)}`;
      })
      .sort();
  expect(tally(watched(removed.mock.calls))).toEqual(tally(listeners));
});

test.each(['/practice', '/review', '/nope'])(
  'issue 2 AC11: clicking the logo and name on %s goes to the Library',
  (pathname) => {
    renderAt(pathname);

    const brand = screen.getByRole('link', { name: 'OffTab' });
    fireEvent.click(brand.querySelector('svg') ?? brand);

    expect(location.pathname).toBe('/library');
    expect(screen.queryByRole('heading', { level: 2, name: 'Library' })).not.toBeNull();
    expect(brand.hasAttribute('aria-current')).toBe(false);
  },
);

const viewHeading = (name: string) => screen.getByRole('heading', { level: 2, name });

/** Focuses a link before activating it, as a keyboard does; fireEvent.click alone does not. */
function activate(link: HTMLElement) {
  link.focus();
  fireEvent.click(link);
}

test.each(['/nope', '/library/nope'])(
  'issue 2 AC12: focus moves to the new heading when the focused link on %s disappears',
  (pathname) => {
    renderAt(pathname);

    activate(screen.getByRole('link', { name: 'Go to the Library' }));

    expect(document.activeElement).toBe(viewHeading('Library'));
  },
);

test.each([
  ['/library', 'Library'],
  ['/nope', 'Page not found'],
  ['/', 'Library'],
])('issue 2 AC12: opening %s leaves focus alone', (pathname, heading) => {
  renderAt(pathname);

  expect(document.activeElement).toBe(document.body);

  // Positive control: the same heading can take focus.
  viewHeading(heading).focus();
  expect(document.activeElement).toBe(viewHeading(heading));
});

test('issue 2 AC12: focus stays on a nav or logo link that is still on the page', () => {
  renderAt('/nope');

  for (const link of [navLink('Practice'), screen.getByRole('link', { name: 'OffTab' })]) {
    activate(link);
    expect(document.activeElement).toBe(link);
  }

  // Positive control: a view change does move focus once the focused link is gone.
  history.pushState(null, '', '/nope');
  fireEvent.popState(window);
  activate(screen.getByRole('link', { name: 'Go to the Library' }));
  expect(document.activeElement).toBe(viewHeading('Library'));
});

test.each([
  ['/library/', 'Library'],
  ['/practice/', 'Practice'],
  ['/review/', 'Review'],
])(
  'issue 2 AC7: the current link on %s replaces the entry with the plain address',
  (path, name) => {
    renderAt(path);
    const length = history.length;

    fireEvent.click(navLink(name));

    expectView(path.slice(0, -1), name, name);
    expect(history.length).toBe(length);

    // Positive control: a link to another view does add an entry.
    fireEvent.click(navLink(name === 'Review' ? 'Library' : 'Review'));
    expect(history.length).toBe(length + 1);
  },
);

test('issue 2 AC11: the logo on /library/ adds no history entry', () => {
  renderAt('/library/');
  const length = history.length;

  fireEvent.click(screen.getByRole('link', { name: 'OffTab' }));

  expect(location.pathname).toBe('/library');
  expect(history.length).toBe(length);
});

test('issue 2 AC12: a view change with nothing focused also focuses the new heading', () => {
  renderAt('/library');
  expect(document.activeElement).toBe(document.body);

  // What Back or Forward does: the address changes, then popstate fires.
  history.pushState(null, '', '/review');
  fireEvent.popState(window);

  expect(document.activeElement).toBe(viewHeading('Review'));
});

const hrefs = () => navLinks().map((link) => link.getAttribute('href'));
const go = (to: string, options?: { replace?: boolean }) => act(() => navigate(to, options));
const address = () => `${location.pathname}${location.search}`;

test('issue 4 AC17: the Library nav link returns to the last folder shown', () => {
  renderAt('/library?folder=Blues/Slow');
  expect(navLink('Library').getAttribute('href')).toBe('/library?folder=Blues/Slow');

  fireEvent.click(navLink('Review'));
  expect(navLink('Library').getAttribute('href')).toBe('/library?folder=Blues/Slow');
  fireEvent.click(navLink('Library'));

  expect(address()).toBe('/library?folder=Blues/Slow');
  expect(navLink('Library').getAttribute('aria-current')).toBe('page');
});

test('issue 4 AC17: going to the root is remembered too', () => {
  renderAt('/library?folder=Blues');

  go('/library');
  fireEvent.click(navLink('Review'));

  expect(navLink('Library').getAttribute('href')).toBe('/library');
});

test('issue 4 AC18: the Practice nav link returns to the last track', () => {
  renderAt('/practice?track=a/b%20%26%20c.mp3');
  const wanted = '/practice?track=a/b%20%26%20c.mp3';
  expect(navLink('Practice').getAttribute('href')).toBe(wanted);

  fireEvent.click(navLink('Review'));
  fireEvent.click(navLink('Practice'));
  expect(address()).toBe(wanted);

  // A Practice address that names no track does not forget the last one.
  go('/practice');
  go('/practice?track=');
  expect(navLink('Practice').getAttribute('href')).toBe(wanted);
});

test('issue 4 AC17: the logo goes to the Library root', () => {
  renderAt('/library?folder=Blues');
  fireEvent.click(navLink('Review'));
  const brand = screen.getByRole('link', { name: 'OffTab' });
  expect(brand.getAttribute('href')).toBe('/library');

  fireEvent.click(brand);

  expect(address()).toBe('/library');
  expect(hrefs()).toEqual(['/library', '/practice', '/review']);
});

test('issue 4 AC7: Back and Forward move between two folders', async () => {
  renderAt('/library?folder=a');
  go('/library?folder=b');

  history.back();
  await waitFor(() => {
    expect(address()).toBe('/library?folder=a');
    expect(navLink('Library').getAttribute('href')).toBe('/library?folder=a');
  });
  history.forward();
  await waitFor(() => expect(navLink('Library').getAttribute('href')).toBe('/library?folder=b'));
});

test('issue 4 AC7: navigate adds an entry only for a different address', () => {
  renderAt('/library?folder=a%20b');
  const length = history.length;

  // The same folder, however it is written.
  go('/library?folder=a+b');
  go('/library?folder=a%20b');
  expect(history.length).toBe(length);
  expect(address()).toBe('/library?folder=a%20b');

  // Only a trailing slash differs: replaced.
  go('/library/?folder=a+b');
  expect(history.length).toBe(length);
  expect(location.pathname).toBe('/library/');

  // Positive control: another folder is a new entry, unless replacing was asked for.
  go('/library?folder=c', { replace: true });
  expect(history.length).toBe(length);
  expect(address()).toBe('/library?folder=c');
  go('/library?folder=d');
  expect(history.length).toBe(length + 1);
});

test('issue 4 AC7: a change of folder alone moves dropped focus to the heading', () => {
  renderAt('/library');
  expect(document.activeElement).toBe(document.body);

  go('/library?folder=a');
  expect(document.activeElement).toBe(viewHeading('Library'));

  // The same folder written another way is not a change.
  viewHeading('Library').blur();
  go('/library/?folder=a');
  expect(document.activeElement).toBe(document.body);
});

test('issue 4 AC5: focus moves to the heading when a folder link removes itself', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    const folder = new URL(url, 'http://localhost').searchParams.get('folder') ?? '';
    const folders = folder === '' ? ['Blues'] : [];
    return Response.json({ status: 'ok', root: 'tracks', folder, folders, files: [] });
  });
  renderAt('/library');

  activate(await screen.findByRole('link', { name: 'Blues' }));

  expect(document.activeElement).toBe(viewHeading('Library'));
  await screen.findByText(/No tracks here yet/);
});

test('issue 4 AC18: a reloaded Practice address shows its track', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({
      status: 'ok',
      root: 'tracks',
      folder: '',
      folders: [],
      files: [
        { name: 'song.mp3', size: 1 },
        { name: 'song.json', size: 60, text: '{"key":{"tonic":"D","mode":"minor"},"tempo":61}' },
      ],
    }),
  );

  // A reload starts the app afresh at this address.
  renderAt('/practice?track=song.mp3');

  expect(await screen.findByText('61 BPM')).not.toBeNull();
  expect(screen.queryByText('D minor')).not.toBeNull();
});
