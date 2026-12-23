import { PracticeIcon } from './icons';
import { ViewPanel } from './ViewPanel';

export function PracticeView() {
  return (
    <ViewPanel title="Practice" icon={<PracticeIcon />}>
      <p>Playing along with a track will happen here.</p>
    </ViewPanel>
  );
}
