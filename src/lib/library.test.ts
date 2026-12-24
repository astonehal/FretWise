import { expect, test } from 'vitest';
import {
  AUDIO_EXTENSIONS,
  compareNames,
  errorLines,
  formatKey,
  formatTempo,
  isAudioName,
} from './library';

test('issue 4 AC15: the supported audio extensions', () => {
  expect([...AUDIO_EXTENSIONS].sort()).toEqual(
    ['.aac', '.flac', '.m4a', '.mp3', '.ogg', '.opus', '.wav'].sort(),
  );
});

test.each([
  'a.mp3',
  'a.wav',
  'a.flac',
  'a.ogg',
  'a.opus',
  'a.m4a',
  'a.aac',
  'A.MP3',
  'b.Flac',
  'two.dots.wav',
])('issue 4 AC15: %s is audio', (name) => {
  expect(isAudioName(name)).toBe(true);
});

test.each(['a.json', 'a.txt', 'a.mp4', 'mp3', 'a.mp3.json', 'a.mp3x', '.mp3', ''])(
  'issue 4 AC15: "%s" is not audio',
  (name) => {
    expect(isAudioName(name)).toBe(false);
  },
);

test('issue 4 AC16: names sort ignoring case and comparing numbers by value', () => {
  const names = ['Track 10', 'beta', 'Track 2', 'Alpha', 'track 1'];

  expect(names.sort(compareNames)).toEqual(['Alpha', 'beta', 'track 1', 'Track 2', 'Track 10']);
});

test('issue 4 AC16: names that differ only in case compare equal', () => {
  expect(compareNames('Song', 'song')).toBe(0);
  // Accents are not case.
  expect(compareNames('resume', 'résumé')).not.toBe(0);
});

test.each([
  [{ tonic: 'A', mode: 'major' }, 'A major'],
  [{ tonic: 'F#', mode: 'minor' }, 'F# minor'],
] as const)('issue 4 AC2: key %o reads "%s"', (key, text) => {
  expect(formatKey(key)).toBe(text);
});

test.each([
  [96, '96 BPM'],
  [92.5, '92.5 BPM'],
])('issue 4 AC2: tempo %s reads "%s"', (tempo, text) => {
  expect(formatTempo(tempo)).toBe(text);
});

test('issue 4 AC4: up to 3 lines of a message are shown', () => {
  expect(errorLines('one')).toEqual({ lines: ['one'], more: 0 });
  expect(errorLines('one\ntwo\nthree')).toEqual({ lines: ['one', 'two', 'three'], more: 0 });
});

test('issue 4 AC4: lines beyond 3 are counted', () => {
  expect(errorLines('1\n2\n3\n4')).toEqual({ lines: ['1', '2', '3'], more: 1 });
  expect(errorLines('1\n2\n3\n4\n5\n6')).toEqual({ lines: ['1', '2', '3'], more: 3 });
});
