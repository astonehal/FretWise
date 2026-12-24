import { describe, expect, test } from 'vitest';
import { isSafeSegment, libraryUrl, parentFolder, practiceUrl, splitTrackPath } from './trackPath';

test.each(['Blues', 'slow blues.mp3', 'a.b', 'Björk & friends #1 + 2', '%2e%2e', "it's (live)"])(
  'issue 4 AC21: %j is an ordinary path segment',
  (segment) => {
    expect(isSafeSegment(segment)).toBe(true);
  },
);

test.each([
  ['empty', ''],
  ['current folder', '.'],
  ['parent folder', '..'],
  ['dot name', '.hidden'],
  ['backslash', 'a\\b'],
  ['slash', 'a/b'],
  ['colon', 'a:b'],
  ['drive letter', 'C:'],
  ['trailing dot', 'sub.'],
  ['trailing space', 'sub '],
  ['null', 'a\0b'],
  ['newline', 'a\nb'],
  ['delete', 'a\x7fb'],
  ['C1 control', 'a\x85b'],
])('issue 4 AC21: a segment that is or has a %s is rejected', (_, segment) => {
  expect(isSafeSegment(segment)).toBe(false);
});

test.each([
  ['song.mp3', '', 'song.mp3'],
  ['Blues/song.mp3', 'Blues', 'song.mp3'],
  ['a/b/song.mp3', 'a/b', 'song.mp3'],
])('issue 4 AC6: %s splits into folder and file name', (path, folder, fileName) => {
  expect(splitTrackPath(path)).toEqual({ folder, fileName });
});

test.each([
  ['a/b/c', 'a/b'],
  ['a', ''],
  ['', ''],
])('issue 4 AC6: the parent of "%s" is "%s"', (folder, parent) => {
  expect(parentFolder(folder)).toBe(parent);
});

describe('issue 4 AC6: addresses', () => {
  test('the root folder and no track have plain addresses', () => {
    expect(libraryUrl('')).toBe('/library');
    expect(practiceUrl(null)).toBe('/practice');
  });

  test('slashes stay readable', () => {
    expect(libraryUrl('a/b')).toBe('/library?folder=a/b');
    expect(practiceUrl('a/song.mp3')).toBe('/practice?track=a/song.mp3');
  });

  test.each(['My Songs/a & b', 'C# +1/50%', 'Björk/日本', 'a=b?c', '%2F'])(
    'the name "%s" survives the round trip',
    (path) => {
      const read = (url: string, name: string) =>
        new URL(url, 'http://localhost').searchParams.get(name);

      expect(read(libraryUrl(path), 'folder')).toBe(path);
      expect(read(practiceUrl(path), 'track')).toBe(path);
    },
  );
});
