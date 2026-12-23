import { NotFoundIcon } from './icons';
import { Link } from './Link';
import { ViewPanel } from './ViewPanel';

export function NotFoundView() {
  return (
    <ViewPanel title="Page not found" icon={<NotFoundIcon />}>
      <p>There is nothing at this address.</p>
      <Link className="button" to="/library">
        Go to the Library
      </Link>
    </ViewPanel>
  );
}
