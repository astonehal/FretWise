export type ViewId = 'library' | 'practice' | 'review';
export type Route = ViewId | 'not-found';

export const VIEWS: readonly { id: ViewId; path: `/${ViewId}`; label: string }[] = [
  { id: 'library', path: '/library', label: 'Library' },
  { id: 'practice', path: '/practice', label: 'Practice' },
  { id: 'review', path: '/review', label: 'Review' },
];

/** One trailing slash makes no difference: '/library/' is the same view as '/library'. */
export function stripTrailingSlash(pathname: string): string {
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

/** Matching is exact and case-sensitive, except that one trailing slash is ignored. */
export function matchRoute(pathname: string): Route {
  if (pathname === '/') return 'library';
  const path = stripTrailingSlash(pathname);
  return VIEWS.find((view) => view.path === path)?.id ?? 'not-found';
}
