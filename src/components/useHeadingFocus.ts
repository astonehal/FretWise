import { useEffect, useRef } from 'react';

/**
 * When a change of view removes the focused element, such as the not-found view's link or a folder
 * link, focuses the view's heading so that keyboard and screen reader users are not dropped on
 * <body>. `view` names what is shown: the route and its query. Nothing happens on first load, or
 * while the focused element is still on the page. A change with nothing focused (Back after
 * clicking empty space) also focuses the heading, on purpose.
 */
export function useHeadingFocus(view: string): void {
  const previousView = useRef(view);

  useEffect(() => {
    // Also true on both StrictMode mount runs and on the "/" redirect.
    if (previousView.current === view) return;
    previousView.current = view;
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('main h2')?.focus();
    }
  }, [view]);
}
