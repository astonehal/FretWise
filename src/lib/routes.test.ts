import { expect, test } from 'vitest';
import { matchRoute } from './routes';

test.each([
  ['/', 'library'],
  ['/library', 'library'],
  ['/practice', 'practice'],
  ['/review', 'review'],
  ['/library/', 'library'],
  ['/practice/', 'practice'],
  ['/review/', 'review'],
] as const)('issue 2 AC2: %s matches %s', (pathname, route) => {
  expect(matchRoute(pathname)).toBe(route);
});

test.each(['/nope', '/library/nope', '/Library', '/library//', '//'])(
  'issue 2 AC4: %s is not found',
  (pathname) => {
    expect(matchRoute(pathname)).toBe('not-found');
  },
);
