import { Ajv } from 'ajv';
import { describe, expect, it, vi } from 'vitest';
import exampleText from '../../examples/slow-blues.json?raw';
import { loadSidecar, MAX_SIDECAR_BYTES, type SidecarFile } from './sidecarLoader';
import schemaText from './sidecar.schema.json?raw';

const valid = {
  title: 'Slow blues',
  key: { tonic: 'A', mode: 'major' },
  tempo: 96,
  chords: [
    { time: 0, chord: 'A7' },
    { time: 10, chord: 'D7' },
  ],
};
const sidecar = (content: string, name = 'slow-blues.json') => new File([content], name);
const load = (...files: SidecarFile[]) => loadSidecar('slow-blues.mp3', files);

async function failureOf(...files: SidecarFile[]) {
  const result = await load(...files);
  if (result.ok) throw new Error('expected a failure');
  return result;
}

const unreadable: SidecarFile = {
  name: 'slow-blues.json',
  size: 10,
  text: () => Promise.reject(new DOMException('permission was lost', 'NotReadableError')),
};

describe('loading a sidecar', () => {
  it('issue 3 AC2: picks the matching file and returns its values', async () => {
    const other = sidecar('{}', 'other.json');
    const audio = sidecar('', 'slow-blues.mp3');

    await expect(load(other, audio, sidecar(JSON.stringify(valid)))).resolves.toStrictEqual({
      ok: true,
      fileName: 'slow-blues.json',
      metadata: valid,
    });
  });

  it('issue 3 AC2: accepts any iterable of files', async () => {
    const files = new Set([sidecar(JSON.stringify(valid))]);

    await expect(loadSidecar('slow-blues.mp3', files)).resolves.toMatchObject({ metadata: valid });
  });

  it('issue 3 AC13: loads a file saved with a byte-order mark', async () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
    const file = new File([bom, JSON.stringify(valid)], 'slow-blues.json');

    expect(file.size).toBe(3 + JSON.stringify(valid).length);
    await expect(load(file)).resolves.toMatchObject({ ok: true, metadata: valid });
  });
});

describe('missing sidecar', () => {
  it('issue 3 AC7: names the expected file', async () => {
    await expect(failureOf(sidecar('{}', 'other.json'))).resolves.toStrictEqual({
      ok: false,
      kind: 'missing-sidecar',
      fileName: 'slow-blues.json',
      message: 'slow-blues.json: no sidecar file with this name beside slow-blues.mp3',
    });
  });

  it.each(['Slow-Blues.json', 'slow-blues.JSON'])(
    'issue 3 AC7: does not use %s, and says it exists',
    async (name) => {
      const failure = await failureOf(sidecar(JSON.stringify(valid), name));

      expect(failure.kind).toBe('missing-sidecar');
      expect(failure.message).toContain(`${name} exists`);
      expect(failure.message).toContain('rename it to slow-blues.json');
    },
  );
});

describe('unreadable and unparseable files', () => {
  it('issue 3 AC8: reports a file that cannot be read, without throwing', async () => {
    await expect(failureOf(unreadable)).resolves.toStrictEqual({
      ok: false,
      kind: 'unreadable-file',
      fileName: 'slow-blues.json',
      message:
        'slow-blues.json: the file could not be read (NotReadableError: permission was lost)',
    });
  });

  it('issue 3 AC8: does not reject when the list of files throws', async () => {
    const files: Iterable<SidecarFile> = {
      [Symbol.iterator]: () => {
        throw new Error('the folder is gone');
      },
    };

    await expect(loadSidecar('slow-blues.mp3', files)).resolves.toStrictEqual({
      ok: false,
      kind: 'unreadable-file',
      fileName: 'slow-blues.json',
      message: 'slow-blues.json: the file could not be read (Error: the folder is gone)',
    });
  });

  it('issue 3 AC8: does not reject when text() gives no text', async () => {
    const file: SidecarFile = {
      name: 'slow-blues.json',
      size: 10,
      text: () => Promise.resolve(undefined as unknown as string),
    };

    const result = load(file);

    await expect(result).resolves.toMatchObject({ ok: false, kind: 'unreadable-file' });
    expect((await failureOf(file)).message).toContain(
      'slow-blues.json: the file could not be read (TypeError: ',
    );
  });

  it('issue 3 AC8: does not read a file over the size limit', async () => {
    const text = vi.fn(() => Promise.resolve(JSON.stringify(valid)));
    const sized = (size: number) => ({ name: 'slow-blues.json', size, text });

    const failure = await failureOf(sized(MAX_SIDECAR_BYTES + 1));

    expect(failure.kind).toBe('unreadable-file');
    expect(failure.message).toContain('slow-blues.json: the file is too large');
    expect(text).not.toHaveBeenCalled();
    await expect(load(sized(MAX_SIDECAR_BYTES))).resolves.toMatchObject({ ok: true });
    expect(text).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['', 'the file is empty'],
    ['{"key"', 'not valid JSON'],
    ['[]', 'the top level'],
  ])('issue 3 AC8: names the file and the problem for %j', async (content, problem) => {
    const failure = await failureOf(sidecar(content));

    expect(failure.message).toContain(`slow-blues.json: ${problem}`);
  });
});

describe('telling failures apart', () => {
  it.each([
    ['missing-sidecar', []],
    ['unreadable-file', [unreadable]],
    ['invalid-json', [sidecar('{')]],
    ['invalid-content', [sidecar('{}')]],
  ])('issue 3 AC9: gives the kind %s', async (kind, files) => {
    await expect(failureOf(...files)).resolves.toMatchObject({ kind });
  });
});

describe('committed example sidecar', () => {
  it('issue 3 AC5: loads, with chord changes, and matches the schema', async () => {
    const result = await load(sidecar(exampleText));

    expect(result).toMatchObject({
      ok: true,
      metadata: { key: { tonic: 'A', mode: 'major' }, title: 'Slow blues in A' },
    });
    if (!result.ok) throw new Error(result.message);
    expect(result.metadata.chords.map(({ chord }) => chord)).toStrictEqual([
      'A7',
      'D7',
      'A7',
      'E7',
      'D7',
      'A7',
      'E7',
    ]);
    const validate = new Ajv({ strict: true }).compile(JSON.parse(schemaText) as object);
    expect(validate(JSON.parse(exampleText))).toBe(true);
  });
});
