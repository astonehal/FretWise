import { useMemo, useSyncExternalStore } from 'react';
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

/** The path and query of the address. `search` starts with "?" unless it is empty. */
export function useLocation(): { pathname: string; search: string } {
  // A string, because useSyncExternalStore needs the same value while nothing has changed.
  const address = useSyncExternalStore(
    subscribe,
    () => window.location.pathname + window.location.search,
  );
  return useMemo(() => {
    const start = address.indexOf('?');
    return start < 0
      ? { pathname: address, search: '' }
      : { pathname: address.slice(0, start), search: address.slice(start) };
  }, [address]);
}

/** One spelling for queries that mean the same, such as "a%20b" and "a+b". */
export function canonicalQuery(search: string): string {
  return new URLSearchParams(search).toString();
}

/**
 * Does nothing if the address is already current, and replaces the entry if only a trailing slash
 * differs, so Back never lands on a duplicate entry.
 */
export function navigate(to: string, { replace = false }: { replace?: boolean } = {}): void {
  const current = window.location;
  const target = new URL(to, current.href);
  const sameQuery = canonicalQuery(target.search) === canonicalQuery(current.search);
  if (sameQuery && target.pathname === current.pathname) return;
  const sameView =
    sameQuery && stripTrailingSlash(target.pathname) === stripTrailingSlash(current.pathname);
  if (replace || sameView) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
