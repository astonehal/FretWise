import { useEffect, useState, type ComponentType } from 'react';
import './app.css';
import { AppLayout } from './components/AppLayout';
import { LibraryView } from './components/LibraryView';
import { canonicalQuery, navigate, useLocation } from './components/navigation';
import { NotFoundView } from './components/NotFoundView';
import { PracticeView } from './components/PracticeView';
import { ReviewView } from './components/ReviewView';
import { useHeadingFocus } from './components/useHeadingFocus';
import { matchRoute, type Route } from './lib/routes';
import { libraryUrl, practiceUrl } from './lib/trackPath';

const VIEW_COMPONENTS: Record<Route, ComponentType> = {
  library: LibraryView,
  practice: PracticeView,
  review: ReviewView,
  'not-found': NotFoundView,
};

/** What the nav links return to. Lost on reload. */
interface LastShown {
  folder: string;
  track: string | null;
}

/** Returns `last` itself when the address adds nothing to it. */
function remember(last: LastShown, route: Route, search: string): LastShown {
  const params = new URLSearchParams(search);
  const folder = route === 'library' ? (params.get('folder') ?? '') : last.folder;
  const track = route === 'practice' ? params.get('track') || last.track : last.track;
  return folder === last.folder && track === last.track ? last : { folder, track };
}

export function App() {
  const { pathname, search } = useLocation();
  const route = matchRoute(pathname);
  const View = VIEW_COMPONENTS[route];
  useHeadingFocus(`${route}?${canonicalQuery(search)}`);

  const [last, setLast] = useState<LastShown>({ folder: '', track: null });
  const next = remember(last, route, search);
  // Set during render, so that no frame shows the links from before.
  if (next !== last) setLast(next);

  useEffect(() => {
    if (pathname === '/') navigate('/library', { replace: true });
  }, [pathname]);

  const links = {
    library: libraryUrl(next.folder),
    practice: practiceUrl(next.track),
    review: '/review',
  };

  return (
    <AppLayout route={route} links={links}>
      <View />
    </AppLayout>
  );
}
