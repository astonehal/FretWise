/**
 * Shared valid and invalid sidecar texts, for tests only. The validator tests and the schema
 * agreement test both run every case.
 */
export interface SidecarFixture {
  name: string;
  text: string;
  valid: boolean;
  /** Invalid only by a rule the schema cannot state, so the schema accepts it. */
  loaderOnly?: boolean;
}

const base = { key: { tonic: 'A', mode: 'major' }, tempo: 90 };

const json = (name: string, value: unknown, valid: boolean): SidecarFixture => ({
  name,
  text: JSON.stringify(value),
  valid,
});
const good = (name: string, extra: object) => json(name, { ...base, ...extra }, true);
const bad = (name: string, extra: object) => json(name, { ...base, ...extra }, false);
const chords = (...entries: [number, string][]) =>
  entries.map(([time, chord]) => ({ time, chord }));
const raw = (name: string, text: string): SidecarFixture => ({ name, text, valid: false });
const outOfOrder = (name: string, ...times: number[]): SidecarFixture => ({
  ...bad(name, { chords: times.map((time) => ({ time, chord: 'A7' })) }),
  loaderOnly: true,
});

export const SIDECAR_FIXTURES: readonly SidecarFixture[] = [
  // valid
  good('every field', {
    $schema: '../src/data/sidecar.schema.json',
    version: 1,
    title: 'Slow blues',
    chords: chords([0, 'A7'], [2.5, 'D7'], [5, 'E7']),
  }),
  good('required fields only, no chords', {}),
  good('empty chords', { chords: [] }),
  good('lowest tempo', { tempo: 20 }),
  good('highest tempo', { tempo: 300 }),
  good('decimal tempo', { tempo: 92.5 }),
  good('flat tonic and minor mode', { key: { tonic: 'Bb', mode: 'minor' } }),
  good('first chord after time 0', { chords: chords([1.5, 'A']) }),
  good('chord symbols with accidentals, qualities and bass notes', {
    chords: chords(
      [0, 'C#m7b5'],
      [1, 'Bbmaj7/D'],
      [2, 'F/A#'],
      [3, 'G7#9'],
      [4, 'Ebdim7/Gb'],
      [5, 'D13'],
    ),
  }),

  good('every chord quality, and a slash bass', {
    chords: chords(
      [0, 'A'],
      [1, 'Bm'],
      [2, 'C5'],
      [3, 'D6'],
      [4, 'Em6'],
      [5, 'F7'],
      [6, 'Gmaj7'],
      [7, 'Am7'],
      [8, 'Bm7b5'],
      [9, 'Cdim'],
      [10, 'Ddim7'],
      [11, 'Eaug'],
      [12, 'Fsus2'],
      [13, 'Gsus4'],
      [14, 'Aadd9'],
      [15, 'B9'],
      [16, 'Cmaj9'],
      [17, 'Dm9'],
      [18, 'E11'],
      [19, 'F13'],
      [20, 'G7b9'],
      [21, 'A7#9'],
      [22, 'D7/F#'],
    ),
  }),
  // Written out, not taken from TONICS, so that a name dropped there and in the schema fails.
  good('tonic C', { key: { tonic: 'C', mode: 'major' } }),
  good('tonic C#', { key: { tonic: 'C#', mode: 'major' } }),
  good('tonic Db', { key: { tonic: 'Db', mode: 'major' } }),
  good('tonic D', { key: { tonic: 'D', mode: 'major' } }),
  good('tonic D#', { key: { tonic: 'D#', mode: 'major' } }),
  good('tonic Eb', { key: { tonic: 'Eb', mode: 'major' } }),
  good('tonic E', { key: { tonic: 'E', mode: 'major' } }),
  good('tonic F', { key: { tonic: 'F', mode: 'major' } }),
  good('tonic F#', { key: { tonic: 'F#', mode: 'major' } }),
  good('tonic Gb', { key: { tonic: 'Gb', mode: 'major' } }),
  good('tonic G', { key: { tonic: 'G', mode: 'major' } }),
  good('tonic G#', { key: { tonic: 'G#', mode: 'major' } }),
  good('tonic Ab', { key: { tonic: 'Ab', mode: 'major' } }),
  good('tonic A', { key: { tonic: 'A', mode: 'major' } }),
  good('tonic A#', { key: { tonic: 'A#', mode: 'major' } }),
  good('tonic Bb', { key: { tonic: 'Bb', mode: 'major' } }),
  good('tonic B', { key: { tonic: 'B', mode: 'major' } }),

  // missing required fields
  json('missing key', { tempo: 90 }, false),
  json('missing tempo', { key: base.key }, false),
  bad('missing tonic', { key: { mode: 'major' } }),
  bad('missing mode', { key: { tonic: 'A' } }),
  bad('missing chord time', { chords: [{ chord: 'A7' }] }),
  bad('missing chord symbol', { chords: [{ time: 0 }] }),

  // malformed values
  bad('key is a string', { key: 'A major' }),
  bad('key is null', { key: null }),
  bad('tonic in lower case', { key: { tonic: 'a', mode: 'major' } }),
  bad('tonic not in the list', { key: { tonic: 'Cb', mode: 'major' } }),
  bad('unknown mode', { key: { tonic: 'A', mode: 'dorian' } }),
  bad('tempo is a string', { tempo: '120' }),
  bad('tempo below the range', { tempo: 19.999 }),
  bad('tempo above the range', { tempo: 300.001 }),
  bad('empty title', { title: '' }),
  bad('title of spaces only', { title: '  \t ' }),
  bad('title is a number', { title: 5 }),
  bad('version 2', { version: 2 }),
  bad('version as a string', { version: '1' }),
  bad('$schema is a number', { $schema: 1 }),
  bad('chords is an object', { chords: {} }),
  bad('chords is null', { chords: null }),
  bad('chord entry is a string', { chords: ['A7'] }),
  bad('chord entry is an array', { chords: [[0, 'A7']] }),
  bad('chord time is a string', { chords: [{ time: '0', chord: 'A7' }] }),
  bad('negative chord time', { chords: chords([-1, 'A7']) }),
  bad('chord alias min', { chords: chords([0, 'Amin']) }),
  bad('chord alias dash', { chords: chords([0, 'A-']) }),
  bad('no-chord marker', { chords: chords([0, 'N.C.']) }),
  bad('chord root in lower case', { chords: chords([0, 'a7']) }),
  bad('chord with a trailing newline', { chords: chords([0, 'A7\n']) }),
  bad('chord is a number', { chords: [{ time: 0, chord: 7 }] }),
  bad('several errors at once', {
    key: { tonic: 'H', mode: 'maj' },
    tempo: 1000,
    chords: chords([-1, 'X']),
  }),

  // unknown fields
  bad('unknown top-level field', { chord: [] }),
  bad('unknown field in key', { key: { tonic: 'A', mode: 'major', scale: 'blues' } }),
  bad('unknown field in a chord entry', { chords: [{ time: 0, chord: 'A7', beats: 4 }] }),
  bad('constructor as a field', { constructor: 1 }),
  bad('toString as a field', { toString: 1 }),
  raw(
    '__proto__ as a field',
    '{"key":{"tonic":"A","mode":"major"},"tempo":90,"__proto__":{"title":"x"}}',
  ),

  // numbers out of JavaScript range
  raw('tempo 1e400', '{"key":{"tonic":"A","mode":"major"},"tempo":1e400}'),
  raw(
    'chord time 1e400',
    '{"key":{"tonic":"A","mode":"major"},"tempo":90,"chords":[{"time":1e400,"chord":"A"}]}',
  ),

  // chord time order
  outOfOrder('repeated chord time', 0, 4, 4),
  outOfOrder('chord times out of order', 0, 8, 4),

  // not a JSON object
  raw('empty text', ''),
  raw('whitespace only', ' \n\t '),
  raw('not JSON', '{"key": '),
  raw('trailing comma', '{"tempo": 90,}'),
  raw('top level is an array', '[]'),
  raw('top level is null', 'null'),
  raw('top level is a number', '42'),
  raw('top level is a string', '"A major"'),
];
