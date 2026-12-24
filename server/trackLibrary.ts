import type { Dirent } from 'node:fs';
import { lstat, readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { MAX_SIDECAR_BYTES } from '../src/data/sidecarLoader.ts';
import { isAudioName, type ListedFile, type TrackListing } from '../src/lib/library.ts';
import { sidecarNameFor } from '../src/lib/sidecar.ts';
import { isSafeSegment } from '../src/lib/trackPath.ts';

const errorCode = (error: unknown) => (error as NodeJS.ErrnoException).code ?? 'unknown error';

/** By byte-order mark, as a browser's Blob.text() was accepted to do in issue 3. */
function decode(bytes: Buffer): string {
  let encoding = 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
  // TextDecoder drops the mark that matches its encoding.
  return new TextDecoder(encoding).decode(bytes);
}

/** Null if the file has gone since the folder was read. */
async function readListedFile(
  filePath: string,
  name: string,
  isSidecar: boolean,
): Promise<ListedFile | null> {
  let size = 0;
  try {
    size = (await lstat(filePath)).size;
    // An oversized sidecar goes without text, and loadSidecar rejects it by its size.
    if (!isSidecar || size > MAX_SIDECAR_BYTES) return { name, size };
    return { name, size, text: decode(await readFile(filePath)) };
  } catch (error) {
    if (errorCode(error) === 'ENOENT') return null;
    // The code only: the full message names absolute paths.
    return { name, size, error: errorCode(error) };
  }
}

async function isFolder(dir: string): Promise<boolean> {
  try {
    return (await stat(dir)).isDirectory();
  } catch (error) {
    if (errorCode(error) === 'ENOENT') return false;
    throw error;
  }
}

/**
 * `folder` is never joined onto the root as given: each segment must be the exact name of a real
 * directory that readdir returns, which excludes links, "..", and Windows aliases of a name.
 */
async function findFolder(rootDir: string, folder: string): Promise<string | null> {
  let current = rootDir;
  for (const segment of folder === '' ? [] : folder.split('/')) {
    if (!isSafeSegment(segment)) return null;
    const entries: Dirent[] = await readdir(current, { withFileTypes: true });
    const entry = entries.find((candidate) => candidate.name === segment);
    if (!entry?.isDirectory()) return null;
    current = path.join(current, entry.name);
  }
  return current;
}

/**
 * One folder of the track folder, read from disk on every call. Symlinks and junctions inside it
 * are left out. Rejects if a folder cannot be read.
 */
export async function readListing(
  rootDir: string,
  rootLabel: string,
  folder: string,
): Promise<TrackListing> {
  if (!(await isFolder(rootDir))) return { status: 'no-root', root: rootLabel };
  const dir = await findFolder(rootDir, folder);
  if (dir === null) return { status: 'not-found', root: rootLabel };

  const entries = await readdir(dir, { withFileTypes: true });
  const folders = entries
    .filter((entry) => entry.isDirectory() && isSafeSegment(entry.name))
    .map((entry) => entry.name);
  const names = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((name) => isAudioName(name) || name.toLowerCase().endsWith('.json'));
  const sidecars = new Set(names.filter(isAudioName).map(sidecarNameFor));

  // One after another, so that a large folder does not run out of file handles.
  const files: ListedFile[] = [];
  for (const name of names) {
    const file = await readListedFile(path.join(dir, name), name, sidecars.has(name));
    if (file) files.push(file);
  }
  return { status: 'ok', root: rootLabel, folder, folders, files };
}
