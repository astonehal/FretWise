import { useEffect, useRef } from 'react';
import type { Route } from '../lib/routes';

/**
 * When a view change removes the focused element, such as the not-found view's link, focuses the
 * new view's heading so that keyboard and screen reader users are not dropped on <body>. Nothing
 * happens on first load, or while the focused element is still on the page. A view change with
 * nothing focused (Back after clicking empty space) also focuses the heading, on purpose.
 */
export function useHeadingFocus(route: Route): void {
  const previousRoute = useRef(route);

  useEffect(() => {
    // Also true on both StrictMode mount runs and on the "/" redirect.
    if (previousRoute.current === route) return;
    previousRoute.current = route;
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('main h2')?.focus();
    }
  }, [route]);
}
