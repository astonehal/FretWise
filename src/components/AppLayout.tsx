import type { ReactNode } from 'react';
import { VIEWS, type Route } from '../lib/routes';

export function AppLayout({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <>
      <header>
        <h1>FretWise</h1>
        <nav aria-label="Main">
          {VIEWS.map((view) => (
            <a key={view.id} href={view.path} aria-current={view.id === route ? 'page' : undefined}>
              {view.label}
            </a>
          ))}
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
