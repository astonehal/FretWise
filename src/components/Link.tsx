import type { MouseEvent, ReactNode } from 'react';
import { navigate } from './navigation';

/** A real link that changes the view without a reload. */
export function Link({
  to,
  current = false,
  className,
  children,
}: {
  to: string;
  current?: boolean;
  className?: string;
  children: ReactNode;
}) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    // Modified and non-primary clicks keep the browser's behaviour, such as opening a new tab.
    const modified = event.ctrlKey || event.shiftKey || event.metaKey || event.altKey;
    if (event.defaultPrevented || event.button !== 0 || modified) return;
    event.preventDefault();
    navigate(to);
  }

  return (
    <a
      href={to}
      className={className}
      aria-current={current ? 'page' : undefined}
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
