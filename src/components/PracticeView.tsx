import type { Track } from '../data/trackLibrary';
import { errorLines, formatKey, formatTempo } from '../lib/library';
import { libraryUrl, splitTrackPath } from '../lib/trackPath';
import { PracticeIcon } from './icons';
import { Link } from './Link';
import { useLocation } from './navigation';
import { useTrackListing } from './useTrackListing';
import { ViewPanel } from './ViewPanel';

export function PracticeView() {
  const { search } = useLocation();
  const path = new URLSearchParams(search).get('track');

  return (
    <ViewPanel title="Practice" icon={<PracticeIcon />}>
      {path ? (
        <SelectedTrack path={path} />
      ) : (
        <>
          <p className="message">No track is selected. Choose one in the Library.</p>
          <LibraryLink />
        </>
      )}
    </ViewPanel>
  );
}

function LibraryLink() {
  return (
    <Link to={libraryUrl('')} className="button">
      Go to the Library
    </Link>
  );
}

/** Lists the track's folder, so the sidecar is read again on every visit. */
function SelectedTrack({ path }: { path: string }) {
  const { folder, fileName } = splitTrackPath(path);
  const { listing, retry } = useTrackListing(folder);

  if (listing.status === 'loading') {
    return (
      <p role="status" className="message">
        Loading the track...
      </p>
    );
  }
  if (listing.status === 'error') {
    return (
      <>
        <p role="alert" className="message">
          The track could not be loaded.
        </p>
        <button
          type="button"
          className="button"
          onClick={(event) => {
            // The button goes away with the error, so focus moves to the view heading first.
            event.currentTarget.closest('section')?.querySelector('h2')?.focus();
            retry();
          }}
        >
          Try again
        </button>
        <LibraryLink />
      </>
    );
  }

  const track =
    listing.status === 'ok'
      ? listing.tracks.find((candidate) => candidate.fileName === fileName)
      : undefined;
  if (!track) {
    return (
      <>
        <p className="message">The track {path} could not be found.</p>
        <LibraryLink />
      </>
    );
  }
  return <TrackDetails track={track} />;
}

function TrackDetails({ track }: { track: Track }) {
  const { sidecar } = track;

  if (!sidecar.ok) {
    const { lines, more } = errorLines(sidecar.message);
    return (
      <>
        <p className="message">{track.path} cannot be opened.</p>
        <div className="track-problem">
          {lines.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
          {more > 0 && <p>and {more} more</p>}
        </div>
        <LibraryLink />
      </>
    );
  }

  return (
    <>
      <h3 className="track-name">{track.name}</h3>
      <dl className="track-facts">
        <div>
          <dt>Key</dt>
          <dd>{formatKey(sidecar.metadata.key)}</dd>
        </div>
        <div>
          <dt>Tempo</dt>
          <dd>{formatTempo(sidecar.metadata.tempo)}</dd>
        </div>
      </dl>
      <p className="message">Playback comes later.</p>
    </>
  );
}
