import type { ComponentType, ReactNode } from 'react';
import { VIEWS, type Route, type ViewId } from '../lib/routes';
import { BrandMark, LibraryIcon, PracticeIcon, ReviewIcon } from './icons';

const NAV_ICONS: Record<ViewId, ComponentType> = {
  library: LibraryIcon,
  practice: PracticeIcon,
  review: ReviewIcon,
};

export function AppLayout({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <BrandMark />
            <h1>FretWise</h1>
          </div>
          <nav aria-label="Main">
            {VIEWS.map((view) => {
              const NavIcon = NAV_ICONS[view.id];
              return (
                <a
                  key={view.id}
                  href={view.path}
                  aria-current={view.id === route ? 'page' : undefined}
                >
                  <NavIcon />
                  {view.label}
                </a>
              );
            })}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
