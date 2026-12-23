import { render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from './App';

beforeEach(() => {
  history.replaceState(null, '', '/');
});

function renderAt(pathname: string) {
  history.replaceState(null, '', pathname);
  render(<App />);
}

function navLinks() {
  return within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link');
}

test('issue 1 AC7: the placeholder page shows the FretWise heading', () => {
  render(<App />);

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
