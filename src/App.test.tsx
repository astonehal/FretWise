import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';

beforeEach(() => {
  history.replaceState(null, '', '/');
});

afterEach(() => {
  vi.restoreAllMocks();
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

test('issue 1 AC7: the placeholder page shows the FretWise heading', () => {
  renderApp();

  expect(screen.queryByRole('heading', { level: 1, name: 'FretWise' })).not.toBeNull();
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

test.each(routes)('issue 2 AC9: %s has FretWise as the only level 1 heading', (pathname) => {
  renderAt(pathname);

  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings.map((heading) => heading.textContent)).toEqual(['FretWise']);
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
    calls.filter(([type]) => type === 'popstate' || type === 'fretwise:navigate');

  const { unmount } = renderAt('/library');
  unmount();

  const listeners = watched(added.mock.calls);
  expect(new Set(listeners.map(([type]) => type))).toEqual(
    new Set(['popstate', 'fretwise:navigate']),
  );
  expect(watched(removed.mock.calls)).toEqual(listeners.map(([type, fn]) => [type, fn]));
});

test.each(['/practice', '/review', '/nope'])(
  'issue 2 AC11: clicking the logo and name on %s goes to the Library',
  (pathname) => {
    renderAt(pathname);

    const brand = screen.getByRole('link', { name: 'FretWise' });
    fireEvent.click(brand.querySelector('svg') ?? brand);

    expect(location.pathname).toBe('/library');
    expect(screen.queryByRole('heading', { level: 2, name: 'Library' })).not.toBeNull();
    expect(brand.hasAttribute('aria-current')).toBe(false);
  },
);
