import { useEffect, type ComponentType } from 'react';
import './app.css';
import { AppLayout } from './components/AppLayout';
import { LibraryView } from './components/LibraryView';
import { navigate, usePathname } from './components/navigation';
import { NotFoundView } from './components/NotFoundView';
import { PracticeView } from './components/PracticeView';
import { ReviewView } from './components/ReviewView';
import { useHeadingFocus } from './components/useHeadingFocus';
import { matchRoute, type Route } from './lib/routes';

const VIEW_COMPONENTS: Record<Route, ComponentType> = {
  library: LibraryView,
  practice: PracticeView,
  review: ReviewView,
  'not-found': NotFoundView,
};

export function App() {
  const pathname = usePathname();
  const route = matchRoute(pathname);
  const View = VIEW_COMPONENTS[route];
  useHeadingFocus(route);

  useEffect(() => {
    if (pathname === '/') navigate('/library', { replace: true });
  }, [pathname]);

  return (
    <AppLayout route={route}>
      <View />
    </AppLayout>
  );
}
