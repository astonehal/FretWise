import type { ComponentType } from 'react';
import './app.css';
import { AppLayout } from './components/AppLayout';
import { LibraryView } from './components/LibraryView';
import { NotFoundView } from './components/NotFoundView';
import { PracticeView } from './components/PracticeView';
import { ReviewView } from './components/ReviewView';
import { matchRoute, type Route } from './lib/routes';

const VIEW_COMPONENTS: Record<Route, ComponentType> = {
  library: LibraryView,
  practice: PracticeView,
  review: ReviewView,
  'not-found': NotFoundView,
};

export function App() {
  const route = matchRoute(window.location.pathname);
  const View = VIEW_COMPONENTS[route];

  return (
    <AppLayout route={route}>
      <View />
    </AppLayout>
  );
}
