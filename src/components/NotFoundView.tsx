import { NotFoundIcon } from './icons';
import { ViewPanel } from './ViewPanel';

export function NotFoundView() {
  return (
    <ViewPanel title="Page not found" icon={<NotFoundIcon />}>
      <p>There is nothing at this address.</p>
      <a className="button" href="/library">
        Go to the Library
      </a>
    </ViewPanel>
  );
}
