import { afterEach, expect, test, vi } from 'vitest';
import type { ListedFile, TrackListing } from '../lib/library';
import { buildContents, fetchListing } from './trackLibrary';

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(response: Response) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    void url;
    void init;
    return response;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const ok: TrackListing = { status: 'ok', root: 'tracks', folder: '', folders: [], files: [] };

test.each<TrackListing>([
  ok,
  {
    ...ok,
    folders: ['a'],
    files: [
      { name: 'a.mp3', size: 1 },
      { name: 'a.json', size: 2, text: '{}' },
      { name: 'b.json', size: 2, error: 'EACCES' },
    ],
  },
  { status: 'no-root', root: 'tracks' },
  { status: 'not-found', root: 'tracks' },
])('issue 4 AC1: fetchListing returns a %o reply', async (listing) => {
  stubFetch(Response.json(listing));

  expect(await fetchListing('', new AbortController().signal)).toEqual(listing);
});

test('issue 4 AC8: fetchListing asks for the folder without any cache', async () => {
  const fetch = stubFetch(Response.json(ok));
  const { signal } = new AbortController();

  await fetchListing('My Songs/a & b#1+2', signal);

  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, init] = fetch.mock.calls[0];
  const asked = new URL(url, 'http://localhost');
  expect(asked.pathname).toBe('/api/tracks');
  expect(asked.searchParams.get('folder')).toBe('My Songs/a & b#1+2');
  expect(init).toEqual({ cache: 'no-store', signal });
});

test.each([500, 404, 405])('issue 4 AC11: fetchListing rejects on HTTP %s', async (status) => {
  // A good body, so that only the status can be the reason.
  stubFetch(Response.json(ok, { status }));

  await expect(fetchListing('', new AbortController().signal)).rejects.toThrow(`${status}`);
});

test.each([
  ['not JSON', '<!doctype html>'],
  ['null', 'null'],
  ['an array', '[]'],
  ['an unknown status', '{"status":"error","root":"tracks"}'],
  ['no root', '{"status":"no-root"}'],
  ['no folder list', '{"status":"ok","root":"t","folder":"","files":[]}'],
  ['a folder that is not text', '{"status":"ok","root":"t","folder":"","folders":[1],"files":[]}'],
  ['no file list', '{"status":"ok","root":"t","folder":"","folders":[]}'],
  [
    'a file without a size',
    '{"status":"ok","root":"t","folder":"","folders":[],"files":[{"name":"a"}]}',
  ],
  [
    'a file text that is not text',
    '{"status":"ok","root":"t","folder":"","folders":[],"files":[{"name":"a","size":1,"text":2}]}',
  ],
])('issue 4 AC11: fetchListing rejects a reply that is %s', async (_, body) => {
  stubFetch(new Response(body));

  await expect(fetchListing('', new AbortController().signal)).rejects.toThrow();
});

const valid = (extra: object = {}) =>
  JSON.stringify({ version: 1, key: { tonic: 'A', mode: 'major' }, tempo: 96, ...extra });

const audio = (name: string): ListedFile => ({ name, size: 10 });
const sidecar = (name: string, text: string): ListedFile => ({ name, size: text.length, text });

function contents(files: ListedFile[], { folder = '', folders = [] as string[] } = {}) {
  return buildContents({ status: 'ok', root: 'tracks', folder, folders, files });
}

test('issue 4 AC2: a track takes its title, key and tempo from its sidecar', async () => {
  const { tracks } = await contents([
    audio('slow.mp3'),
    sidecar('slow.json', valid({ title: 'Slow blues in A', tempo: 92.5 })),
  ]);

  expect(tracks).toHaveLength(1);
  expect(tracks[0]).toMatchObject({
    path: 'slow.mp3',
    fileName: 'slow.mp3',
    name: 'Slow blues in A',
    sidecar: { ok: true, metadata: { key: { tonic: 'A', mode: 'major' }, tempo: 92.5 } },
  });
});

test('issue 4 AC2: without a title the name is the file name without its extension', async () => {
  const { tracks } = await contents(
    [audio('take.two.WAV'), sidecar('take.two.json', valid()), audio('bare.ogg')],
    { folder: 'a/b' },
  );

  expect(tracks.map(({ name, path }) => [name, path])).toEqual([
    ['bare', 'a/b/bare.ogg'],
    ['take.two', 'a/b/take.two.WAV'],
  ]);
});

test('issue 4 AC1: only audio files become tracks', async () => {
  const { tracks } = await contents([
    audio('a.mp3'),
    sidecar('a.json', valid()),
    sidecar('lonely.json', valid()),
  ]);

  expect(tracks.map((track) => track.fileName)).toEqual(['a.mp3']);
});

test.each([
  ['missing-sidecar', 'a.json: no sidecar file', []],
  ['invalid-json', 'a.json: ', [sidecar('a.json', '{')]],
  ['invalid-content', 'a.json: key is missing', [sidecar('a.json', '{}')]],
  [
    'unreadable-file',
    'a.json: the file could not be read (Error: EACCES)',
    [{ name: 'a.json', size: 2, error: 'EACCES' }],
  ],
  [
    'unreadable-file',
    'a.json: the file is too large (1048577 bytes',
    [{ name: 'a.json', size: 1_048_577 }],
  ],
] as const)('issue 4 AC4: a %s sidecar is reported as "%s"', async (kind, message, files) => {
  const { tracks } = await contents([audio('a.mp3'), ...files]);

  const result = tracks[0].sidecar;
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.kind).toBe(kind);
  expect(result.message).toContain(message);
  expect(tracks[0].name).toBe('a');
});

test('issue 4 AC13: a near-miss sidecar name is hinted at', async () => {
  const { tracks } = await contents([audio('Song.mp3'), { name: 'song.json', size: 2 }]);

  expect(tracks[0].sidecar).toMatchObject({ ok: false, kind: 'missing-sidecar' });
  expect(!tracks[0].sidecar.ok && tracks[0].sidecar.message).toContain('rename it to Song.json');
});

test('issue 4 AC1: two audio files share one sidecar and are two tracks', async () => {
  const { tracks } = await contents([
    audio('song.wav'),
    audio('song.mp3'),
    sidecar('song.json', valid({ title: 'Song' })),
  ]);

  expect(tracks.map(({ name, fileName, sidecar }) => [name, fileName, sidecar.ok])).toEqual([
    ['Song', 'song.mp3', true],
    ['Song', 'song.wav', true],
  ]);
});

test('issue 4 AC16: folders and tracks are each sorted by name, numbers by value', async () => {
  const { folders, tracks } = await contents(
    [
      audio('Track 10.mp3'),
      audio('track 2.mp3'),
      // Sorted by its title, not its file name.
      audio('zzz.mp3'),
      sidecar('zzz.json', valid({ title: 'Alpha' })),
      audio('b.mp3'),
      sidecar('b.json', valid({ title: 'Same' })),
      audio('a10.mp3'),
      sidecar('a10.json', valid({ title: 'same' })),
      audio('a9.mp3'),
      sidecar('a9.json', valid({ title: 'Same' })),
    ],
    { folders: ['Set 10', 'set 2', 'Acoustic'] },
  );

  expect(folders).toEqual(['Acoustic', 'set 2', 'Set 10']);
  expect(tracks.map((track) => track.fileName)).toEqual([
    'zzz.mp3',
    'a9.mp3',
    'a10.mp3',
    'b.mp3',
    'track 2.mp3',
    'Track 10.mp3',
  ]);
});

test('issue 4 AC16: file names that compare equal are ordered the same way every time', async () => {
  const files = [audio('song.mp3'), audio('Song.mp3')];

  for (const order of [files, [...files].reverse()]) {
    const { tracks } = await contents(order);
    expect(tracks.map((track) => track.fileName)).toEqual(['Song.mp3', 'song.mp3']);
  }
});
