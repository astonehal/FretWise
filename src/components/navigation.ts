import { useSyncExternalStore } from 'react';
import { stripTrailingSlash } from '../lib/routes';

// pushState and replaceState fire no event of their own; Back and Forward fire popstate.
const NAVIGATE_EVENT = 'offtab:navigate';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

/**
 * Does nothing if the path is already current, and replaces the entry if only a trailing slash
 * differs, so Back never lands on a duplicate entry.
 */
export function navigate(path: string, { replace = false }: { replace?: boolean } = {}): void {
  const current = window.location.pathname;
  if (path === current) return;
  const sameView = stripTrailingSlash(path) === stripTrailingSlash(current);
  if (replace || sameView) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
