import type { ComponentType, ReactNode } from 'react';
import { VIEWS, type Route, type ViewId } from '../lib/routes';
import { BrandMark, LibraryIcon, PracticeIcon, ReviewIcon } from './icons';
import { Link } from './Link';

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
          <h1>
            <Link to="/library" className="brand">
              <BrandMark />
              FretWise
            </Link>
          </h1>
          <nav aria-label="Main">
            {VIEWS.map((view) => {
              const NavIcon = NAV_ICONS[view.id];
              return (
                <Link key={view.id} to={view.path} current={view.id === route}>
                  <NavIcon />
                  {view.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
