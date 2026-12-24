import { compareNames, isAudioName, type ListedFile, type TrackListing } from '../lib/library';
import type { SidecarResult } from '../lib/sidecar';
import { loadSidecar, type SidecarFile } from './sidecarLoader';

export interface Track {
  /** Relative to the track folder. For later playback issues. */
  path: string;
  fileName: string;
  name: string;
  sidecar: SidecarResult;
}

export interface FolderContents {
  folders: string[];
  tracks: Track[];
}

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isOptionalString = (value: unknown) => value === undefined || typeof value === 'string';

const isListedFile = (value: unknown) =>
  isObject(value) &&
  typeof value.name === 'string' &&
  typeof value.size === 'number' &&
  isOptionalString(value.text) &&
  isOptionalString(value.error);

function isListing(value: unknown): value is TrackListing {
  if (!isObject(value) || typeof value.root !== 'string') return false;
  if (value.status === 'no-root' || value.status === 'not-found') return true;
  return (
    value.status === 'ok' &&
    typeof value.folder === 'string' &&
    Array.isArray(value.folders) &&
    value.folders.every((folder) => typeof folder === 'string') &&
    Array.isArray(value.files) &&
    value.files.every(isListedFile)
  );
}

/** Rejects if the request fails or the reply is not a listing. */
export async function fetchListing(folder: string, signal: AbortSignal): Promise<TrackListing> {
  const query = new URLSearchParams({ folder });
  const response = await fetch(`/api/tracks?${query}`, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`The track listing failed with HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!isListing(body)) throw new Error('The track listing has an unexpected shape');
  return body;
}

function asSidecarFile({ name, size, text, error }: ListedFile): SidecarFile {
  return {
    name,
    size,
    text: async () => {
      if (text === undefined) throw new Error(error ?? 'no content was sent');
      return text;
    },
  };
}

function compareTracks(a: Track, b: Track): number {
  // The last comparison is by code unit, so that names differing only in case have one order.
  return (
    compareNames(a.name, b.name) ||
    compareNames(a.fileName, b.fileName) ||
    (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0)
  );
}

export async function buildContents(
  listing: Extract<TrackListing, { status: 'ok' }>,
): Promise<FolderContents> {
  const files = listing.files.map(asSidecarFile);
  const prefix = listing.folder === '' ? '' : `${listing.folder}/`;
  const tracks = await Promise.all(
    listing.files
      .filter((file) => isAudioName(file.name))
      .map(async ({ name: fileName }): Promise<Track> => {
        const sidecar = await loadSidecar(fileName, files);
        const title = sidecar.ok ? sidecar.metadata.title : undefined;
        return {
          path: `${prefix}${fileName}`,
          fileName,
          name: title ?? fileName.slice(0, fileName.lastIndexOf('.')),
          sidecar,
        };
      }),
  );
  return {
    folders: [...listing.folders].sort(compareNames),
    tracks: tracks.sort(compareTracks),
  };
}
