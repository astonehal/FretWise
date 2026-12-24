// Backslash, slash, colon (drive letters and alternate streams) and control characters.
const FORBIDDEN = /[\\/:\p{Cc}]/u;

/**
 * Whether `segment` can be one folder or file name below the track folder. Rejects "." and "..",
 * dot names, and a trailing dot or space, which Windows drops when it opens a path.
 */
export function isSafeSegment(segment: string): boolean {
  return (
    segment !== '' &&
    !segment.startsWith('.') &&
    !segment.endsWith('.') &&
    !segment.endsWith(' ') &&
    !FORBIDDEN.test(segment)
  );
}

/** `path` is relative to the track folder, with "/" between segments. */
export function splitTrackPath(path: string): { folder: string; fileName: string } {
  const slash = path.lastIndexOf('/');
  return { folder: path.slice(0, Math.max(slash, 0)), fileName: path.slice(slash + 1) };
}

export function parentFolder(folder: string): string {
  return splitTrackPath(folder).folder;
}

/** Keeps "/" readable; it is safe in a query. */
function encodePath(path: string): string {
  return encodeURIComponent(path).replaceAll('%2F', '/');
}

export function libraryUrl(folder: string): string {
  return folder === '' ? '/library' : `/library?folder=${encodePath(folder)}`;
}

export function practiceUrl(track: string | null): string {
  return track === null ? '/practice' : `/practice?track=${encodePath(track)}`;
}
