import type { ReactNode } from 'react';
import { Fretboard } from './Fretboard';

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
        <h2>{title}</h2>
        {children}
      </div>
      <Fretboard />
    </section>
  );
}
