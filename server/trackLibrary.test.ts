// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import * as fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ListedFile, TrackListing } from '../src/lib/library';
import { readListing } from './trackLibrary';

// Passes through unless a test says otherwise: Windows cannot make a file unreadable with chmod.
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    readdir: vi.fn(actual.readdir),
    readFile: vi.fn(actual.readFile),
    stat: vi.fn(actual.stat),
    lstat: vi.fn(actual.lstat),
  };
});

const actualFs = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');

let base: string;
let root: string;

beforeEach(() => {
  base = mkdtempSync(path.join(os.tmpdir(), 'offtab-listing-'));
  root = path.join(base, 'tracks');
  mkdirSync(root);
});

afterEach(() => {
  vi.mocked(fsPromises.readdir).mockImplementation(actualFs.readdir);
  vi.mocked(fsPromises.readFile).mockImplementation(actualFs.readFile);
  rmSync(base, { recursive: true, force: true });
});

function write(relative: string, content: string | Buffer = '') {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

async function list(folder = '') {
  const listing = await readListing(root, 'tracks', folder);
  if (listing.status !== 'ok') throw new Error(`status ${listing.status}`);
  return listing;
}

const byName = (files: ListedFile[]) =>
  Object.fromEntries(files.map((file) => [file.name, file] as const));

const names = (listing: Extract<TrackListing, { status: 'ok' }>) =>
  listing.files.map((file) => file.name).sort();

test('issue 4 AC1: one folder is listed, with its subfolders and audio files', async () => {
  write('a.mp3', 'abc');
  write('B.WAV');
  write('Blues/deeper/c.flac');

  const listing = await readListing(root, 'tracks', '');

  expect(listing).toMatchObject({ status: 'ok', root: 'tracks', folder: '', folders: ['Blues'] });
  expect(byName((await list()).files)['a.mp3']).toEqual({ name: 'a.mp3', size: 3 });
  expect(names(await list())).toEqual(['B.WAV', 'a.mp3']);
  expect(await list('Blues')).toMatchObject({ folder: 'Blues', folders: ['deeper'], files: [] });
  expect(names(await list('Blues/deeper'))).toEqual(['c.flac']);
});

test('issue 4 AC15: dot entries and other files are left out', async () => {
  write('a.mp3');
  write('.hidden.mp3');
  write('.cache/b.mp3');
  write('notes.txt');
  write('cover.jpg');
  write('lonely.json', '{}');

  const listing = await list();

  expect(listing.folders).toEqual([]);
  // A lone .json file is sent by name only, so that a near-miss name can be hinted at.
  expect(byName(listing.files)).toEqual({
    'a.mp3': { name: 'a.mp3', size: 0 },
    'lonely.json': { name: 'lonely.json', size: 2 },
  });
});

test('issue 4 AC2: a sidecar text is sent only for an exact pair', async () => {
  write('song.mp3');
  write('song.wav');
  write('song.json', '{"a":1}');
  write('Other.mp3');
  write('other.json', '{"b":2}');
  write('sub/deep.mp3');
  write('deep.json', '{"c":3}');

  const files = byName((await list()).files);

  expect(files['song.json']).toEqual({ name: 'song.json', size: 7, text: '{"a":1}' });
  expect(files['other.json']).toEqual({ name: 'other.json', size: 7 });
  expect(files['deep.json']).toEqual({ name: 'deep.json', size: 7 });
});

test('issue 4 AC4: a sidecar over 1 MiB is sent with its size and no text', async () => {
  write('at.mp3');
  write('at.json', 'x'.repeat(1_048_576));
  write('over.mp3');
  write('over.json', 'x'.repeat(1_048_577));

  const files = byName((await list()).files);

  expect(files['at.json'].text).toHaveLength(1_048_576);
  expect(files['over.json']).toEqual({ name: 'over.json', size: 1_048_577 });
});

const text = '{"title":"Björk 日本"}';

test.each([
  ['UTF-8', Buffer.from(text, 'utf8')],
  ['UTF-8 with a mark', Buffer.from(`\uFEFF${text}`, 'utf8')],
  ['UTF-16 LE', Buffer.from(`\uFEFF${text}`, 'utf16le')],
  ['UTF-16 BE', Buffer.from(`\uFEFF${text}`, 'utf16le').swap16()],
])('issue 4 AC2: a sidecar in %s is decoded without its mark', async (_, bytes) => {
  write('a.mp3');
  write('a.json', bytes);

  expect(byName((await list()).files)['a.json'].text).toBe(text);
});

const failure = (code: string) => Object.assign(new Error(`${code}: C:\\private`), { code });

test('issue 4 AC4: a sidecar that cannot be read carries the error code only', async () => {
  write('a.mp3');
  write('a.json', '{}');
  write('b.mp3');
  vi.mocked(fsPromises.readFile).mockRejectedValue(failure('EACCES'));

  const files = byName((await list()).files);

  expect(files['a.json']).toEqual({ name: 'a.json', size: 2, error: 'EACCES' });
  expect(files['b.mp3']).toEqual({ name: 'b.mp3', size: 0 });
});

test('issue 4 AC10: a missing track folder is reported as such', async () => {
  const missing = path.join(base, 'absent');

  expect(await readListing(missing, 'absent', '')).toEqual({ status: 'no-root', root: 'absent' });
  expect(await readListing(missing, 'absent', 'a')).toEqual({ status: 'no-root', root: 'absent' });
});

test('issue 4 AC10: a file in place of the track folder counts as missing', async () => {
  const file = path.join(base, 'file');
  writeFileSync(file, '');

  expect(await readListing(file, 'file', '')).toEqual({ status: 'no-root', root: 'file' });
});

const notFound = { status: 'not-found', root: 'tracks' };

test.each(['nope', 'Sub/nope', 'a.mp3', 'sub', 'SUB', 'Sub.', 'Sub ', 'Sub/', '/Sub', 'Sub//in'])(
  'issue 4 AC12: "%s" is not a folder',
  async (folder) => {
    write('a.mp3');
    write('Sub/in/b.mp3');
    // Positive control: the real folders are found.
    expect((await list('Sub/in')).files).toHaveLength(1);

    expect(await readListing(root, 'tracks', folder)).toEqual(notFound);
  },
);

test.each([
  '..',
  '../outside',
  'Sub/..',
  'Sub/../..',
  'Sub/../../outside',
  '.',
  './Sub',
  '..\\outside',
  'Sub\\..\\..\\outside',
  '/',
  'C:',
  'C:\\Windows',
  '%2e%2e',
  'NUL',
  'Sub::$INDEX_ALLOCATION',
])('issue 4 AC21: "%s" lists nothing', async (folder) => {
  mkdirSync(path.join(base, 'outside'));
  write('Sub/b.mp3');

  expect(await readListing(root, 'tracks', folder)).toEqual(notFound);
});

test('issue 4 AC21: links out of the track folder are neither listed nor entered', async () => {
  const outside = path.join(base, 'outside');
  mkdirSync(outside);
  writeFileSync(path.join(outside, 'secret.mp3'), '');
  symlinkSync(outside, path.join(root, 'link'), 'junction');

  expect(await list()).toMatchObject({ folders: [], files: [] });
  expect(await readListing(root, 'tracks', 'link')).toEqual(notFound);
});

test('issue 4 AC1: the track folder may itself be a junction', async () => {
  const music = path.join(base, 'music');
  mkdirSync(music);
  writeFileSync(path.join(music, 'a.mp3'), '');
  const linked = path.join(base, 'linked');
  symlinkSync(music, linked, 'junction');

  expect(await readListing(linked, 'linked', '')).toMatchObject({
    status: 'ok',
    files: [{ name: 'a.mp3' }],
  });
});

test('issue 4 AC11: an unreadable folder rejects', async () => {
  vi.mocked(fsPromises.readdir).mockRejectedValue(failure('EACCES'));

  await expect(readListing(root, 'tracks', '')).rejects.toThrow('EACCES');
});

test('issue 4 AC8: each call reads the disk again', async () => {
  expect(names(await list())).toEqual([]);
  write('a.mp3');
  write('a.json', '1');
  expect(byName((await list()).files)['a.json'].text).toBe('1');
  write('a.json', '2');
  expect(byName((await list()).files)['a.json'].text).toBe('2');
  rmSync(path.join(root, 'a.mp3'));
  expect(names(await list())).toEqual(['a.json']);
});
