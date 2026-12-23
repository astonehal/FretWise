import { ReviewIcon } from './icons';
import { ViewPanel } from './ViewPanel';

export function ReviewView() {
  return (
    <ViewPanel title="Review" icon={<ReviewIcon />}>
      <p>Your recorded takes will be reviewed here.</p>
    </ViewPanel>
  );
}
