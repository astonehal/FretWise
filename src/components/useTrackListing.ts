import { useCallback, useEffect, useState } from 'react';
import { buildContents, fetchListing, type FolderContents } from '../data/trackLibrary';

export type TrackListingState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'no-root'; root: string }
  | { status: 'not-found'; root: string }
  | ({ status: 'ok'; root: string } & FolderContents);

async function load(folder: string, signal: AbortSignal): Promise<TrackListingState> {
  const listing = await fetchListing(folder, signal);
  if (listing.status !== 'ok') return listing;
  return { status: 'ok', root: listing.root, ...(await buildContents(listing)) };
}

/** Fetches on every mount and folder change. `retry` asks again. */
export function useTrackListing(folder: string): {
  listing: TrackListingState;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([folder, attempt]);
  const [stored, setStored] = useState<{ key: string; listing: TrackListingState } | null>(null);
  // Dropped during render, so that returning to a folder never shows what it held before.
  if (stored && stored.key !== key) setStored(null);

  useEffect(() => {
    const controller = new AbortController();
    const settle = (listing: TrackListingState) => {
      if (!controller.signal.aborted) setStored({ key, listing });
    };
    load(folder, controller.signal).then(settle, () => settle({ status: 'error' }));
    return () => controller.abort();
  }, [folder, key]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { listing: stored?.key === key ? stored.listing : { status: 'loading' }, retry };
}
