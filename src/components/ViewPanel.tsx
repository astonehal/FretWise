import type { ReactNode } from 'react';

export function ViewPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-body">
        <span className="badge">{icon}</span>
        {/* Focusable by script only: see useHeadingFocus. */}
        <h2 tabIndex={-1}>{title}</h2>
        {children}
      </div>
    </section>
  );
}
