import type { TrackKey } from './sidecar';

export const AUDIO_EXTENSIONS: readonly string[] = [
  '.mp3',
  '.wav',
  '.flac',
  '.ogg',
  '.opus',
  '.m4a',
  '.aac',
];

/** Ignores case. A name that is only an extension, such as ".mp3", is not audio. */
export function isAudioName(name: string): boolean {
  const dot = name.lastIndexOf('.');
  return dot > 0 && AUDIO_EXTENSIONS.includes(name.slice(dot).toLowerCase());
}

export interface ListedFile {
  name: string;
  size: number;
  text?: string;
  error?: string;
}

export type TrackListing =
  | { status: 'ok'; root: string; folder: string; folders: string[]; files: ListedFile[] }
  | { status: 'no-root'; root: string }
  | { status: 'not-found'; root: string };

// "accent" ignores case but not accents.
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'accent' });

export function compareNames(a: string, b: string): number {
  return collator.compare(a, b);
}

export function formatKey(key: TrackKey): string {
  return `${key.tonic} ${key.mode}`;
}

export function formatTempo(tempo: number): string {
  return `${tempo} BPM`;
}

const MAX_ERROR_LINES = 3;

export function errorLines(message: string): { lines: string[]; more: number } {
  const all = message.split('\n');
  const lines = all.slice(0, MAX_ERROR_LINES);
  return { lines, more: all.length - lines.length };
}
