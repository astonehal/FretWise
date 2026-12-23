import { describe, expect, it } from 'vitest';
import {
  parseSidecarText,
  sidecarNameFor,
  validateSidecar,
  type SidecarFieldError,
  type SidecarParseResult,
} from './sidecar';
import { SIDECAR_FIXTURES } from './sidecar.fixtures';

const FILE = 'slow-blues.json';
const base = { key: { tonic: 'A', mode: 'major' }, tempo: 90 };

function errorsOf(result: SidecarParseResult): SidecarFieldError[] {
  if (result.ok || result.kind !== 'invalid-content') {
    throw new Error(`expected invalid-content, got ${JSON.stringify(result)}`);
  }
  return result.errors;
}

const errorsFor = (value: unknown) => errorsOf(validateSidecar(value, FILE));
const fieldsFor = (value: unknown) => errorsFor(value).map((error) => error.field);

function failureOf(text: string) {
  const result = parseSidecarText(text, FILE);
  if (result.ok) throw new Error('expected a failure');
  return result;
}

describe('parsing valid and invalid sidecars', () => {
  it('issue 3 AC4: parses a valid file into typed metadata', () => {
    const text = JSON.stringify({
      $schema: 'x.json',
      version: 1,
      title: 'Slow blues',
      key: { tonic: 'Bb', mode: 'minor' },
      tempo: 92.5,
      chords: [
        { time: 0, chord: 'Bbm7' },
        { time: 2.5, chord: 'F7/A' },
      ],
    });

    expect(parseSidecarText(text, FILE)).toStrictEqual({
      ok: true,
      fileName: FILE,
      metadata: {
        key: { tonic: 'Bb', mode: 'minor' },
        tempo: 92.5,
        title: 'Slow blues',
        chords: [
          { time: 0, chord: 'Bbm7' },
          { time: 2.5, chord: 'F7/A' },
        ],
      },
    });
  });

  it('issue 3 AC4: reports a missing required field, with no value found', () => {
    const errors = errorsFor({ key: base.key });

    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe('tempo');
    expect(errors[0]).not.toHaveProperty('found');
    expect(errors[0].message).toContain(FILE);
    expect(errors[0].message).toContain('tempo is missing');
    expect(errors[0].message).toContain('a number from 20 to 300');
  });

  it('issue 3 AC4: reports a malformed value with the value found', () => {
    const errors = errorsFor({ ...base, tempo: '120' });

    expect(errors).toStrictEqual([
      {
        field: 'tempo',
        found: '120',
        expected: 'a number from 20 to 300',
        message: 'slow-blues.json: tempo: found "120", expected a number from 20 to 300',
      },
    ]);
  });

  it.each(SIDECAR_FIXTURES)('issue 3 AC4: fixture "$name" is valid: $valid', (fixture) => {
    expect(parseSidecarText(fixture.text, FILE).ok).toBe(fixture.valid);
  });
});

describe('content errors', () => {
  it('issue 3 AC3: returns no metadata and names the file, field, value and expectation', () => {
    const result = validateSidecar(
      {
        ...base,
        chords: [
          { time: 0, chord: 'A7' },
          { time: 1, chord: 'D7' },
          { time: 2, chord: 'Amin' },
        ],
      },
      FILE,
    );

    expect(result).not.toHaveProperty('metadata');
    const [error] = errorsOf(result);
    expect(error.field).toBe('chords[2].chord');
    expect(error.found).toBe('Amin');
    expect(error.message).toContain('slow-blues.json: chords[2].chord: found "Amin", expected ');
    expect(result).toHaveProperty('message', error.message);
  });

  it.each([
    ['key', { ...base, key: null }],
    ['key.tonic', { ...base, key: { tonic: 'a', mode: 'major' } }],
    ['key.mode', { ...base, key: { tonic: 'A', mode: 'dorian' } }],
    ['key.mode', { ...base, key: { tonic: 'A' } }],
    ['title', { ...base, title: '   ' }],
    ['version', { ...base, version: 2 }],
    ['$schema', { ...base, $schema: 1 }],
    ['chords', { ...base, chords: null }],
    ['chords[0]', { ...base, chords: ['A7'] }],
    ['chords[0].time', { ...base, chords: [{ chord: 'A7' }] }],
    ['chords[0].chord', { ...base, chords: [{ time: 0 }] }],
  ])('issue 3 AC3: names the field %s', (field, value) => {
    expect(fieldsFor(value)).toStrictEqual([field]);
  });

  it.each([NaN, Infinity, -Infinity])('issue 3 AC3: rejects a tempo of %s', (tempo) => {
    const [error] = errorsFor({ ...base, tempo });

    expect(error.field).toBe('tempo');
    expect(error.message).toContain(`found ${tempo},`);
  });

  it('issue 3 AC3: cuts a long string found to 80 characters in the message', () => {
    const [error] = errorsFor({ ...base, tempo: 'x'.repeat(5000) });

    expect(error.message).toContain(`"${'x'.repeat(80)}..."`);
    expect(error.message).not.toContain('x'.repeat(81));
  });

  it('issue 3 AC3: cuts a long string between characters, not inside one', () => {
    const note = '\u{1F3B8}';
    const long = `${'x'.repeat(79)}${note}tail`;
    const [value] = errorsFor({ ...base, tempo: long });
    const [name] = errorsFor({ ...base, [long]: 1 });

    expect(value.message).toContain(`"${'x'.repeat(79)}${note}..."`);
    expect(name.field).toBe(`"${'x'.repeat(79)}${note}..."`);
  });

  it('issue 3 AC3: keeps a string of 80 two-unit characters whole', () => {
    const notes = '\u{1F3B8}'.repeat(80);
    const [error] = errorsFor({ ...base, tempo: notes });

    expect(error.message).toContain(`found "${notes}",`);
  });

  it('issue 3 AC3: cuts a long unknown field name', () => {
    const [error] = errorsFor({ ...base, ['y'.repeat(5000)]: 1 });

    expect(error.field).toBe(`${'y'.repeat(80)}...`);
    expect(error.message.length).toBeLessThan(300);
  });

  it('issue 3 AC3: describes a deeply nested value without printing it', () => {
    let deep: unknown[] = [];
    for (let i = 0; i < 100_000; i += 1) deep = [deep];

    expect(errorsFor({ ...base, tempo: deep })[0].message).toContain('found an array,');
    expect(errorsFor({ ...base, tempo: { a: 1 } })[0].message).toContain('found an object,');
  });
});

describe('sidecars without chord changes', () => {
  it.each([base, { ...base, chords: [] }])(
    'issue 3 AC6: gives an empty chord list for %o',
    (value) => {
      expect(validateSidecar(value, FILE)).toStrictEqual({
        ok: true,
        fileName: FILE,
        metadata: { key: base.key, tempo: 90, chords: [] },
      });
    },
  );
});

describe('text that is not a JSON object', () => {
  it.each(['', '  \n '])('issue 3 AC8: says the file is empty for %j', (text) => {
    expect(failureOf(text)).toStrictEqual({
      ok: false,
      kind: 'invalid-json',
      fileName: FILE,
      message: 'slow-blues.json: the file is empty',
    });
  });

  it('issue 3 AC8: names the file and suggests UTF-8 for text that is not JSON', () => {
    const failure = failureOf('{"key": ');

    expect(failure.kind).toBe('invalid-json');
    expect(failure.message).toContain('slow-blues.json: not valid JSON');
    expect(failure.message).toContain('UTF-8');
  });

  it.each(['[]', 'null', '42', '"A"'])(
    'issue 3 AC8: rejects the top level %s as content',
    (text) => {
      const failure = failureOf(text);

      expect(errorsOf(failure).map((error) => error.field)).toStrictEqual(['']);
      expect(failure.message).toContain('slow-blues.json: the top level: found ');
      expect(failure.message).toContain('expected an object');
    },
  );
});

describe('telling failures apart', () => {
  it('issue 3 AC9: gives invalid JSON and invalid content different kinds', () => {
    expect(failureOf('{').kind).toBe('invalid-json');
    expect(failureOf('{}').kind).toBe('invalid-content');
  });
});

describe('several invalid fields', () => {
  it('issue 3 AC10: reports all of them in one result', () => {
    const result = validateSidecar(
      {
        key: { tonic: 'H', mode: 'maj' },
        tempo: 1000,
        title: '',
        chords: [{ time: -1, chord: 'X' }, 7],
      },
      FILE,
    );

    const fields = errorsOf(result).map((error) => error.field);
    expect(fields).toStrictEqual([
      'key.tonic',
      'key.mode',
      'tempo',
      'title',
      'chords[0].time',
      'chords[0].chord',
      'chords[1]',
    ]);
    if (result.ok) throw new Error('expected a failure');
    expect(result.message.split('\n')).toHaveLength(fields.length);
  });
});

describe('unknown fields', () => {
  it.each([
    ['chord', { ...base, chord: [] }],
    ['constructor', { ...base, constructor: 1 }],
    ['toString', { ...base, toString: 1 }],
    ['key.scale', { ...base, key: { ...base.key, scale: 'blues' } }],
    ['chords[0].beats', { ...base, chords: [{ time: 0, chord: 'A', beats: 4 }] }],
  ])('issue 3 AC11: rejects and names %s', (field, value) => {
    const errors = errorsFor(value);

    expect(errors.map((error) => error.field)).toStrictEqual([field]);
    expect(errors[0].message).toContain(field);
  });

  it.each([
    ['', '""'],
    [' ', '" "'],
    ['a\nb', '"a\\nb"'],
    ['a.b', '"a.b"'],
    ['a\u2028b\u0085c', '"a\\u2028b\\u0085c"'],
  ])('issue 3 AC11: quotes and escapes the unknown name %j', (name, shown) => {
    const errors = errorsFor({
      ...base,
      [name]: 1,
      key: { ...base.key, [name]: 1 },
      chords: [{ time: 0, chord: 'A', [name]: 1 }],
    });

    const fields = [shown, `key.${shown}`, `chords[0].${shown}`];
    expect(errors.map((error) => error.field)).toStrictEqual(fields);
    for (const [index, error] of errors.entries()) {
      expect(error.message).toContain(`${FILE}: ${fields[index]}: found 1, expected `);
    }
  });

  it('issue 3 AC3: escapes line separators in a string found', () => {
    const [error] = errorsFor({ ...base, tempo: 'a\u2028b\u0085c' });

    expect(error.message).toContain('found "a\\u2028b\\u0085c",');
  });

  it('issue 3 AC8: keeps the reason for invalid JSON on one line', () => {
    const failure = failureOf('{"a":\n x}');

    expect(failure.message).toContain('not valid JSON');
    expect(failure.message).not.toContain('\n');
  });

  it('issue 3 AC11: rejects __proto__ as an unknown field', () => {
    const text = '{"key":{"tonic":"A","mode":"major"},"tempo":90,"__proto__":{"title":"x"}}';

    expect(errorsOf(failureOf(text)).map((error) => error.field)).toStrictEqual(['__proto__']);
  });
});

describe('chord times', () => {
  const at = (...times: unknown[]) => ({
    ...base,
    chords: times.map((time) => ({ time, chord: 'A7' })),
  });

  it('issue 3 AC12: names a negative time', () => {
    expect(fieldsFor(at(0, -2))).toStrictEqual(['chords[1].time']);
  });

  it('issue 3 AC12: names a repeated time and the time it must exceed', () => {
    const errors = errorsFor(at(0, 4, 4));

    expect(errors.map((error) => error.field)).toStrictEqual(['chords[2].time']);
    expect(errors[0].found).toBe(4);
    expect(errors[0].expected).toBe('a time greater than 4');
  });

  it('issue 3 AC12: names only the entry that breaks the order', () => {
    expect(fieldsFor(at(0, 10, 5, 7))).toStrictEqual(['chords[2].time']);
  });

  it('issue 3 AC12: does not compare against a time that is invalid by itself', () => {
    expect(fieldsFor(at(5, -1, '9', 3))).toStrictEqual([
      'chords[1].time',
      'chords[2].time',
      'chords[3].time',
    ]);
    expect(errorsFor(at(5, -1, '9', 3))[2].expected).toBe('a time greater than 5');
  });
});

describe('sidecar file name', () => {
  it.each([
    ['slow-blues.mp3', 'slow-blues.json'],
    ['blues.in.a.mp3', 'blues.in.a.json'],
    ['song', 'song.json'],
    ['.mp3', '.mp3.json'],
  ])('issue 3 AC7: expects %s to have the sidecar %s', (audio, expected) => {
    expect(sidecarNameFor(audio)).toBe(expected);
  });
});
