import { LibraryIcon } from './icons';
import { ViewPanel } from './ViewPanel';

export function LibraryView() {
  return (
    <ViewPanel title="Library" icon={<LibraryIcon />}>
      <p>Your backing tracks will be listed here.</p>
    </ViewPanel>
  );
}
