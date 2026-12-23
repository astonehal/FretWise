export const TONICS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
] as const;
export const MODES = ['major', 'minor'] as const;
export const TEMPO_MIN = 20;
export const TEMPO_MAX = 300;
/** The same text as the schema's "pattern". */
export const CHORD_PATTERN =
  '^[A-G][#b]?(m7b5|maj7|maj9|dim7|dim|aug|sus2|sus4|add9|7b9|7#9|m6|m7|m9|11|13|m|5|6|7|9)?(/[A-G][#b]?)?$';

export type Tonic = (typeof TONICS)[number];
export type Mode = (typeof MODES)[number];
export interface TrackKey {
  tonic: Tonic;
  mode: Mode;
}
/** Lasts until the next change. `time` is in seconds from the start of the audio. */
export interface ChordChange {
  time: number;
  chord: string;
}
export interface TrackMetadata {
  key: TrackKey;
  tempo: number;
  title?: string;
  /** Strictly ascending by time; empty if the sidecar has none. */
  chords: ChordChange[];
}

export interface SidecarFieldError {
  /** For example 'tempo', 'key.mode' or 'chords[2].time'; '' for the top level. */
  field: string;
  /** Absent when the field is missing. */
  found?: unknown;
  expected: string;
  message: string;
}

export interface SidecarSuccess {
  ok: true;
  fileName: string;
  metadata: TrackMetadata;
}
export interface SidecarContentFailure {
  ok: false;
  kind: 'invalid-content';
  fileName: string;
  message: string;
  errors: SidecarFieldError[];
}
export interface SidecarFileFailure {
  ok: false;
  kind: 'missing-sidecar' | 'unreadable-file' | 'invalid-json';
  /** For 'missing-sidecar', the expected name. */
  fileName: string;
  message: string;
}
export type SidecarParseResult =
  SidecarSuccess | SidecarContentFailure | (SidecarFileFailure & { kind: 'invalid-json' });
export type SidecarResult = SidecarSuccess | SidecarContentFailure | SidecarFileFailure;

const MAX_SHOWN = 80;
const TOP_FIELDS = ['$schema', 'version', 'title', 'key', 'tempo', 'chords'];
const KEY_FIELDS = ['tonic', 'mode'];
const CHORD_FIELDS = ['time', 'chord'];
// The "u" flag matches how JSON Schema validators read "pattern".
const CHORD_REGEXP = new RegExp(CHORD_PATTERN, 'u');
// A field name of only these can be shown as it is.
const PLAIN_NAME = /^[\p{L}\p{N}_$-]+$/u;
// Control, format, line separator and paragraph separator characters.
const UNPRINTABLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

type JsonObject = Record<string, unknown>;

interface Report {
  readonly fileName: string;
  readonly errors: SidecarFieldError[];
}

/** Replaces only the last extension; a leading dot does not start an extension. */
export function sidecarNameFor(audioFileName: string): string {
  const dot = audioFileName.lastIndexOf('.');
  return `${dot > 0 ? audioFileName.slice(0, dot) : audioFileName}.json`;
}

/** Counts code points, so a surrogate pair is never split. */
function cut(text: string): string {
  // A code point is at most two units long, so this is enough to find one too many.
  const points = Array.from(text.slice(0, 2 * (MAX_SHOWN + 1)));
  return points.length > MAX_SHOWN ? `${points.slice(0, MAX_SHOWN).join('')}...` : text;
}

/** Writes characters that would break or disguise a line of a message as \u escapes. */
function escapeUnprintable(text: string): string {
  return text.replace(UNPRINTABLE, (character) =>
    Array.from(
      { length: character.length },
      (_, i) => `\\u${character.charCodeAt(i).toString(16).padStart(4, '0')}`,
    ).join(''),
  );
}

function quote(text: string): string {
  return escapeUnprintable(JSON.stringify(cut(text)));
}

/** Never serialises a container, which could be huge or deeply nested. */
function describe(value: unknown): string {
  if (typeof value === 'string') return quote(value);
  if (Array.isArray(value)) return 'an array';
  if (typeof value === 'object' && value !== null) return 'an object';
  return String(value);
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(report: Report, field: string, value: unknown, expected: string): void {
  const label = field === '' ? 'the top level' : field;
  report.errors.push({
    field,
    found: value,
    expected,
    message: `${report.fileName}: ${label}: found ${describe(value)}, expected ${expected}`,
  });
}

/** Checks one property of `parent`, reporting it if it is missing or fails `isValid`. */
function read<T>(
  report: Report,
  parent: JsonObject,
  name: string,
  field: string,
  expected: string,
  isValid: (value: unknown) => value is T,
): T | undefined {
  if (!Object.hasOwn(parent, name)) {
    report.errors.push({
      field,
      expected,
      message: `${report.fileName}: ${field} is missing; expected ${expected}`,
    });
    return undefined;
  }
  const value = parent[name];
  if (isValid(value)) return value;
  invalid(report, field, value, expected);
  return undefined;
}

function rejectUnknown(
  report: Report,
  object: JsonObject,
  allowed: string[],
  prefix: string,
): void {
  const known = new Set(allowed);
  for (const name of Object.keys(object)) {
    if (known.has(name)) continue;
    const expected = `no field of this name (allowed: ${allowed.join(', ')})`;
    const shown = PLAIN_NAME.test(name) ? cut(name) : quote(name);
    invalid(report, `${prefix}${shown}`, object[name], expected);
  }
}

const isTonic = (value: unknown): value is Tonic => TONICS.some((tonic) => tonic === value);
const isMode = (value: unknown): value is Mode => MODES.some((mode) => mode === value);
const isTempo = (value: unknown): value is number =>
  typeof value === 'number' && value >= TEMPO_MIN && value <= TEMPO_MAX;
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isChord = (value: unknown): value is string =>
  typeof value === 'string' && CHORD_REGEXP.test(value);
const isTitle = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';
const isVersion = (value: unknown): value is 1 => value === 1;
const isString = (value: unknown): value is string => typeof value === 'string';
const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

function readKey(report: Report, value: unknown): TrackKey | undefined {
  if (!isObject(value)) return undefined;
  rejectUnknown(report, value, KEY_FIELDS, 'key.');
  const tonics = `one of ${TONICS.join(', ')}`;
  const tonic = read(report, value, 'tonic', 'key.tonic', tonics, isTonic);
  const mode = read(report, value, 'mode', 'key.mode', MODES.join(' or '), isMode);
  return tonic && mode ? { tonic, mode } : undefined;
}

function readChords(report: Report, entries: unknown[]): ChordChange[] {
  const chords: ChordChange[] = [];
  // The last time that was valid by itself, whether or not it was in order.
  let previous: number | undefined;
  for (const [index, entry] of entries.entries()) {
    const field = `chords[${index}]`;
    if (!isObject(entry)) {
      invalid(report, field, entry, 'an object with "time" and "chord"');
      continue;
    }
    rejectUnknown(report, entry, CHORD_FIELDS, `${field}.`);
    const timeRule = 'a number of seconds, 0 or more';
    const time = read(report, entry, 'time', `${field}.time`, timeRule, isTime);
    if (time !== undefined) {
      if (previous !== undefined && time <= previous) {
        invalid(report, `${field}.time`, time, `a time greater than ${previous}`);
      }
      previous = time;
    }
    const chordRule = 'a chord symbol such as A, Bbm7 or D7/F#';
    const chord = read(report, entry, 'chord', `${field}.chord`, chordRule, isChord);
    if (time !== undefined && chord !== undefined) chords.push({ time, chord });
  }
  return chords;
}

function contentFailure(report: Report): SidecarContentFailure {
  return {
    ok: false,
    kind: 'invalid-content',
    fileName: report.fileName,
    message: report.errors.map((error) => error.message).join('\n'),
    errors: report.errors,
  };
}

/** Builds the metadata field by field, so nothing else from the input reaches the result. */
export function validateSidecar(
  value: unknown,
  fileName: string,
): SidecarSuccess | SidecarContentFailure {
  const report: Report = { fileName, errors: [] };
  if (!isObject(value)) {
    invalid(report, '', value, 'an object');
    return contentFailure(report);
  }
  rejectUnknown(report, value, TOP_FIELDS, '');

  const rawKey = read(report, value, 'key', 'key', 'an object with "tonic" and "mode"', isObject);
  const key = readKey(report, rawKey);
  const tempoRule = `a number from ${TEMPO_MIN} to ${TEMPO_MAX}`;
  const tempo = read(report, value, 'tempo', 'tempo', tempoRule, isTempo);
  const optional = <T>(name: string, expected: string, isValid: (v: unknown) => v is T) =>
    Object.hasOwn(value, name) ? read(report, value, name, name, expected, isValid) : undefined;
  const title = optional('title', 'text that is not blank', isTitle);
  optional('version', '1', isVersion);
  optional('$schema', 'a string', isString);
  const chords = readChords(report, optional('chords', 'an array', isArray) ?? []);

  if (report.errors.length > 0 || !key || tempo === undefined) return contentFailure(report);
  const metadata: TrackMetadata = { key, tempo, chords };
  if (title !== undefined) metadata.title = title;
  return { ok: true, fileName, metadata };
}

export function parseSidecarText(text: string, fileName: string): SidecarParseResult {
  const notJson = (problem: string) => ({
    ok: false as const,
    kind: 'invalid-json' as const,
    fileName,
    message: `${fileName}: ${problem}`,
  });
  if (text.trim() === '') return notJson('the file is empty');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    // The reason can quote the file, line breaks included.
    const reason = escapeUnprintable(error instanceof Error ? error.message : String(error));
    return notJson(`not valid JSON (${reason}). Check the syntax and save the file as UTF-8`);
  }
  return validateSidecar(value, fileName);
}
