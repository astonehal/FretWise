import { rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test as base, type Page } from '@playwright/test';
import type { SidecarResult } from '../src/lib/sidecar';

// Every test fails on console errors and uncaught page errors.
const test = base.extend<{ failOnErrors: void }>({
  failOnErrors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      context.on('weberror', (webError) => errors.push(webError.error().message));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

// The app reads sidecars from its track listing (see library.spec.ts). These tests call the loader
// itself on File objects, so they add a file input of their own and import the module's source.
test.beforeEach(async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium-dev',
    'imports the loader source from the dev server, which the built app does not serve',
  );
  await page.goto('/');
  await page.evaluate(() => {
    const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
    input.id = 'sidecar-files';
    document.body.append(input);
  });
});

const EXAMPLE = fileURLToPath(new URL('../examples/slow-blues.json', import.meta.url));
const NAME = 'slow-blues.json';
const AUDIO = 'slow-blues.mp3';
const KEY = { tonic: 'A', mode: 'major' };
const VALID = { key: KEY, tempo: 96 };

type Content = string | Buffer | object;

/** A file as if picked from disk; an object is written as JSON. */
const file = (content: Content, name = NAME) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.isBuffer(content)
    ? content
    : Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)),
});

const choose = (page: Page, files: string | ReturnType<typeof file>[]) =>
  page.locator('#sidecar-files').setInputFiles(files);

/** Calls loadSidecar in the page on whatever is in the file input. */
const loadChosen = (page: Page, audio = AUDIO) =>
  page.evaluate(async (audioName) => {
    const path = '/src/data/sidecarLoader.ts';
    const loader: typeof import('../src/data/sidecarLoader') = await import(
      /* @vite-ignore */ path
    );
    const input = document.querySelector<HTMLInputElement>('#sidecar-files')!;
    return loader.loadSidecar(audioName, input.files!);
  }, audio);

async function load(page: Page, content: Content): Promise<SidecarResult> {
  await choose(page, [file(content)]);
  return loadChosen(page);
}

/** The metadata of a success; fails with the loader's message otherwise. */
function metadata(result: SidecarResult) {
  if (!result.ok) throw new Error(result.message);
  return result.metadata;
}

/** The errors of an invalid-content failure, which must carry no metadata. */
function errors(result: SidecarResult) {
  if (result.ok || result.kind !== 'invalid-content') throw new Error(JSON.stringify(result));
  expect(result).not.toHaveProperty('metadata');
  expect(result.fileName).toBe(NAME);
  for (const { message } of result.errors) expect(result.message).toContain(message);
  return result.errors;
}

test('issue 3 AC2: each audio file name gets the values of its own sidecar', async ({ page }) => {
  const funk = {
    title: 'Funk in E',
    key: { tonic: 'E', mode: 'minor' },
    tempo: 104.5,
    chords: [
      { time: 0.5, chord: 'Em7' },
      { time: 9.25, chord: 'B7#9/D#' },
    ],
  };
  const slow = { title: 'Slow', ...VALID, chords: [{ time: 0, chord: 'A7' }] };
  await choose(page, [file(slow), file(funk, 'funk.in.e.json'), file('audio', AUDIO)]);

  expect(await loadChosen(page, 'funk.in.e.wav')).toEqual({
    ok: true,
    fileName: 'funk.in.e.json',
    metadata: funk,
  });
  expect(await loadChosen(page)).toEqual({ ok: true, fileName: NAME, metadata: slow });
});

test('issue 3 AC3: errors name the file, field, value found and expectation', async ({ page }) => {
  expect(
    errors(
      await load(page, {
        ...VALID,
        chords: [
          { time: 0, chord: 'A7' },
          { time: 5, chord: 'D7' },
          { time: 'soon', chord: 'E7' },
        ],
      }),
    ),
  ).toEqual([
    {
      field: 'chords[2].time',
      found: 'soon',
      expected: 'a number of seconds, 0 or more',
      message: `${NAME}: chords[2].time: found "soon", expected a number of seconds, 0 or more`,
    },
  ]);
  // A missing field has no value found.
  expect(errors(await load(page, { key: KEY }))).toEqual([
    {
      field: 'tempo',
      expected: 'a number from 20 to 300',
      message: `${NAME}: tempo is missing; expected a number from 20 to 300`,
    },
  ]);
});

test('issue 3 AC5: the committed example, picked from disk, loads with its chords', async ({
  page,
}) => {
  await choose(page, EXAMPLE);

  expect(metadata(await loadChosen(page))).toEqual({
    title: 'Slow blues in A',
    key: KEY,
    tempo: 96,
    chords: [
      [0, 'A7'],
      [10, 'D7'],
      [15, 'A7'],
      [20, 'E7'],
      [22.5, 'D7'],
      [25, 'A7'],
      [27.5, 'E7'],
    ].map(([time, chord]) => ({ time, chord })),
  });
});

test('issue 3 AC6: absent or empty chords give an empty list', async ({ page }) => {
  for (const content of [VALID, { ...VALID, chords: [] }]) {
    expect(metadata(await load(page, content))).toEqual({ ...VALID, chords: [] });
  }
});

test('issue 3 AC7: a missing sidecar names the expected file', async ({ page }) => {
  const missing = (name: string, message: string) => ({
    ok: false,
    kind: 'missing-sidecar',
    fileName: name,
    message: `${name}: no sidecar file with this name beside ${message}`,
  });
  // No files chosen at all.
  expect(await loadChosen(page, 'funk.wav')).toEqual(missing('funk.json', 'funk.wav'));

  await choose(page, [file(VALID, 'Slow-Blues.json')]);
  expect(await loadChosen(page)).toEqual(
    missing(
      NAME,
      `${AUDIO}. Slow-Blues.json exists, but the name must match exactly: rename it to ${NAME}`,
    ),
  );
});

test('issue 3 AC8: empty, non-JSON, non-object and oversized files fail by name', async ({
  page,
}) => {
  const cases: [Content, string, RegExp][] = [
    ['', 'invalid-json', /: the file is empty$/],
    ['{ "tempo": ', 'invalid-json', /: not valid JSON \(.+\)\. Check the syntax/],
    [
      // UTF-16 without a byte-order mark. With one, Chromium's text() decodes it and it loads.
      Buffer.from(JSON.stringify(VALID), 'utf16le'),
      'invalid-json',
      /: not valid JSON .+save the file as UTF-8$/,
    ],
    ['[]', 'invalid-content', /: the top level: found an array, expected an object$/],
    ['42', 'invalid-content', /: the top level: found 42, expected an object$/],
    [
      JSON.stringify(VALID).padEnd(1_048_577),
      'unreadable-file',
      /: the file is too large \(1048577 bytes; the limit is 1048576\)$/,
    ],
  ];
  for (const [content, kind, problem] of cases) {
    const result = await load(page, content);

    expect(result).toMatchObject({ ok: false, kind, fileName: NAME });
    expect(result).toHaveProperty('message', expect.stringMatching(/^slow-blues\.json: /));
    expect(result).toHaveProperty('message', expect.stringMatching(problem));
  }
  // Control for the limit: one byte less is read.
  expect((await load(page, JSON.stringify(VALID).padEnd(1_048_576))).ok).toBe(true);
});

test('issue 3 AC8: a file deleted after it was picked is unreadable, without throwing', async ({
  page,
}, testInfo) => {
  const path = testInfo.outputPath(NAME);
  await writeFile(path, JSON.stringify(VALID));
  await choose(page, path);
  // Control: the same selection reads while the file is there.
  expect((await loadChosen(page)).ok).toBe(true);

  await rm(path);
  const result = await loadChosen(page);

  expect(result).toMatchObject({ ok: false, kind: 'unreadable-file', fileName: NAME });
  expect(result).toHaveProperty(
    'message',
    expect.stringMatching(
      /^slow-blues\.json: the file could not be read \((NotFoundError|NotReadableError): .+\)$/,
    ),
  );
});

test('issue 3 AC9: the kind alone tells the four failures apart', async ({ page }) => {
  const kind = (result: SidecarResult) => (result.ok ? 'ok' : result.kind);

  expect(kind(await loadChosen(page))).toBe('missing-sidecar');
  expect(kind(await load(page, ' '.repeat(1_048_577)))).toBe('unreadable-file');
  expect(kind(await load(page, '{'))).toBe('invalid-json');
  expect(kind(await load(page, {}))).toBe('invalid-content');
});

test('issue 3 AC10: every invalid field is reported in one result', async ({ page }) => {
  const result = await load(page, {
    key: { tonic: 'H', mode: 'dorian' },
    tempo: '120',
    title: '  ',
    version: 2,
    chords: [{ time: -1, chord: 'Amin' }],
  });

  expect(errors(result).map(({ field, found }) => [field, found])).toEqual([
    ['key.tonic', 'H'],
    ['key.mode', 'dorian'],
    ['tempo', '120'],
    ['title', '  '],
    ['version', 2],
    ['chords[0].time', -1],
    ['chords[0].chord', 'Amin'],
  ]);
});

test('issue 3 AC11: an undefined field is rejected and named at each level', async ({ page }) => {
  const chord = { time: 0, chord: 'A7' };
  for (const [content, field] of [
    [{ ...VALID, chord: [] }, 'chord'],
    [{ ...VALID, key: { ...KEY, scale: 'blues' } }, 'key.scale'],
    [{ ...VALID, chords: [chord, { time: 2, chord: 'D7', beat: 1 }] }, 'chords[1].beat'],
    // As text: an object literal would set the prototype instead of adding a field.
    ['{"key":{"tonic":"A","mode":"major"},"tempo":96,"__proto__":{}}', '__proto__'],
  ] as const) {
    expect(errors(await load(page, content)).map((error) => error.field)).toEqual([field]);
  }
});

test('issue 3 AC12: negative, repeated and out-of-order times name the entry', async ({ page }) => {
  for (const [times, field, expected] of [
    [[-0.5, 4], 'chords[0].time', 'a number of seconds, 0 or more'],
    [[0, 4, 4], 'chords[2].time', 'a time greater than 4'],
    [[0, 8, 6, 9], 'chords[2].time', 'a time greater than 8'],
  ] as const) {
    const chords = times.map((time) => ({ time, chord: 'A7' }));

    expect(errors(await load(page, { ...VALID, chords }))).toMatchObject([{ field, expected }]);
  }
});

test('issue 3 AC13: a file with a byte-order mark loads like one without', async ({ page }) => {
  const bom = Buffer.from([0xef, 0xbb, 0xbf]);
  for (const [title, tempo] of [
    ['Blues', 96],
    ['Café shuffle', 132],
  ] as const) {
    const content = { title, key: KEY, tempo };
    await choose(page, [file(Buffer.concat([bom, Buffer.from(JSON.stringify(content))]))]);
    // The mark really is in the file the page holds.
    const start = await page
      .locator('#sidecar-files')
      .evaluate(async (input: HTMLInputElement) =>
        Array.from(new Uint8Array(await input.files![0].slice(0, 3).arrayBuffer())),
      );
    expect(start).toEqual([...bom]);

    expect(metadata(await loadChosen(page))).toEqual({ ...content, chords: [] });
  }
});
