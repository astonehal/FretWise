import type { Track } from '../data/trackLibrary';
import { errorLines, formatKey, formatTempo } from '../lib/library';
import { libraryUrl, parentFolder, practiceUrl } from '../lib/trackPath';
import { FolderIcon, LibraryIcon, RootIcon, UpIcon } from './icons';
import { Link } from './Link';
import { useLocation } from './navigation';
import { useTrackListing, type TrackListingState } from './useTrackListing';
import { ViewPanel } from './ViewPanel';

export function LibraryView() {
  const { search } = useLocation();
  const folder = new URLSearchParams(search).get('folder') ?? '';
  const { listing, retry } = useTrackListing(folder);

  return (
    <ViewPanel title="Library" icon={<LibraryIcon />}>
      {folder !== '' && <FolderBar folder={folder} canGoUp={listing.status !== 'not-found'} />}
      <Contents folder={folder} listing={listing} retry={retry} />
    </ViewPanel>
  );
}

/**
 * A ref for controls that a state change can remove while the address stays the same, which
 * useHeadingFocus does not see. If they hold focus when they go, it moves to the view heading.
 */
function keepFocusInView(controls: HTMLElement) {
  return () => {
    if (controls.contains(document.activeElement)) {
      controls.closest('section')?.querySelector('h2')?.focus();
    }
  };
}

/** Not a <nav>: the page has one navigation landmark, the main one. */
function FolderBar({ folder, canGoUp }: { folder: string; canGoUp: boolean }) {
  return (
    <div className="folder-bar">
      <span className="folder-path">{folder}</span>
      {/* A folder that does not exist offers only the root, below its message. */}
      {canGoUp && (
        <span className="folder-actions" ref={keepFocusInView}>
          <Link to={libraryUrl(parentFolder(folder))} className="chip">
            <UpIcon />
            Up one level
          </Link>
          <Link to={libraryUrl('')} className="chip">
            <RootIcon />
            Root
          </Link>
        </span>
      )}
    </div>
  );
}

function Contents({
  folder,
  listing,
  retry,
}: {
  folder: string;
  listing: TrackListingState;
  retry: () => void;
}) {
  switch (listing.status) {
    case 'loading':
      return (
        <p role="status" className="message">
          Loading tracks...
        </p>
      );
    case 'error':
      return (
        <>
          <p role="alert" className="message">
            The track list could not be loaded.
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
        </>
      );
    case 'no-root':
      return (
        <p className="message">
          There is no track folder yet. Create the folder {listing.root}/ in the project folder, add
          audio files to it, then refresh the page.
        </p>
      );
    case 'not-found':
      return (
        <>
          <p className="message">This folder does not exist.</p>
          <Link to={libraryUrl('')} className="button">
            Go to the root
          </Link>
        </>
      );
    case 'ok': {
      const { root, folders, tracks } = listing;
      if (folders.length === 0 && tracks.length === 0) {
        const where = folder === '' ? `${root}/` : `${root}/${folder}`;
        return (
          <p className="message">
            No tracks here yet. Add audio files to {where} and refresh the page.
          </p>
        );
      }
      const prefix = folder === '' ? '' : `${folder}/`;
      return (
        <>
          {folders.length > 0 && (
            <ul className="rows" aria-label="Folders">
              {folders.map((name) => (
                <li key={name}>
                  <Link to={libraryUrl(`${prefix}${name}`)} className="row folder-row">
                    <FolderIcon />
                    <span className="row-name">{name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {tracks.length > 0 && (
            <ul className="rows" aria-label="Tracks">
              {tracks.map((track) => (
                <TrackRow key={track.fileName} track={track} />
              ))}
            </ul>
          )}
        </>
      );
    }
  }
}

/** Only a track with good metadata is a link; the other rows are plain text. */
function TrackRow({ track }: { track: Track }) {
  const { sidecar } = track;
  const title = (
    <span className="row-title">
      <span className="row-name">{track.name}</span>
      <span className="row-file">{track.fileName}</span>
    </span>
  );

  if (sidecar.ok) {
    return (
      <li>
        <Link to={practiceUrl(track.path)} className="row track-row">
          {title}
          <span className="row-facts">
            <span>{formatKey(sidecar.metadata.key)}</span>
            <span>{formatTempo(sidecar.metadata.tempo)}</span>
          </span>
        </Link>
      </li>
    );
  }

  const missing = sidecar.kind === 'missing-sidecar';
  const { lines, more } = errorLines(sidecar.message);
  return (
    <li className={`row track-row ${missing ? 'row-missing' : 'row-error'}`}>
      {title}
      <span className="row-badge">{missing ? 'No metadata' : 'Error'}</span>
      <span className="row-problem">
        {lines.map((line, index) => (
          <span key={index}>{line}</span>
        ))}
        {more > 0 && <span>and {more} more</span>}
      </span>
    </li>
  );
}
