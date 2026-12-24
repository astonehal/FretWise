import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ListedFile, TrackListing } from '../lib/library';
import { PracticeView } from './PracticeView';

interface Request {
  folder: string;
  signal: AbortSignal;
  reply(listing: TrackListing): void;
  fail(): void;
}

let requests: Request[];
let answer: ((folder: string) => TrackListing) | null;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  history.replaceState(null, '', '/practice');
  requests = [];
  answer = null;
  consoleError = vi.spyOn(console, 'error');
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const folder = new URL(url, 'http://localhost').searchParams.get('folder') ?? '';
    return new Promise<Response>((resolve, reject) => {
      const request: Request = {
        folder,
        signal: init.signal!,
        reply: (listing) => resolve(Response.json(listing)),
        fail: () => reject(new TypeError('Failed to fetch')),
      };
      requests.push(request);
      if (answer) request.reply(answer(folder));
    });
  });
});

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const audio = (name: string): ListedFile => ({ name, size: 10 });
const sidecar = (name: string, value: object): ListedFile => ({
  name,
  size: 100,
  text: JSON.stringify(value),
});
const meta = (tonic: string, mode: string, tempo: number, extra: object = {}) => ({
  version: 1,
  key: { tonic, mode },
  tempo,
  ...extra,
});
const folderOf = (folder: string, files: ListedFile[]): TrackListing => ({
  status: 'ok',
  root: 'tracks',
  folder,
  folders: [],
  files,
});

function show(address: string) {
  history.pushState(null, '', address);
  return render(<PracticeView />, { wrapper: StrictMode });
}

const latest = () => requests[requests.length - 1];
const loading = () => screen.queryByRole('status');
const libraryLink = () => screen.queryByRole('link', { name: 'Go to the Library' });

async function settled() {
  await waitFor(() => expect(loading()).toBeNull());
}

test.each(['/practice', '/practice?track='])(
  'issue 4 AC19: %s says no track is selected and links to the Library',
  (address) => {
    show(address);

    expect(screen.queryByRole('heading', { level: 2, name: 'Practice' })).not.toBeNull();
    expect(screen.queryByText(/No track is selected/)).not.toBeNull();
    expect(libraryLink()?.getAttribute('href')).toBe('/library');
    expect(requests).toHaveLength(0);

    fireEvent.click(libraryLink()!);
    expect(location.pathname).toBe('/library');
  },
);

test('issue 4 AC9: a loading status is shown while the track is fetched', () => {
  show('/practice?track=a.mp3');

  expect(screen.queryByRole('heading', { level: 2, name: 'Practice' })).not.toBeNull();
  expect(loading()?.textContent).toContain('Loading');
  expect(screen.queryByText(/BPM/)).toBeNull();
});

test.each([
  ['a.mp3', '', 'a.mp3', meta('A', 'major', 96, { title: 'Slow blues' }), 'Slow blues', 'A major'],
  [
    'Blues/Slow/take 2 & 3.wav',
    'Blues/Slow',
    'take 2 & 3.wav',
    meta('F#', 'minor', 92.5),
    'take 2 & 3',
    'F# minor',
  ],
])(
  'issue 4 AC3: %s shows its name, key, tempo and the playback note',
  async (path, folder, fileName, value, name, key) => {
    answer = (asked) =>
      folderOf(asked, [
        audio('other.mp3'),
        sidecar('other.json', meta('C', 'major', 200)),
        audio(fileName),
        sidecar(`${fileName.slice(0, -4)}.json`, value),
      ]);
    show(`/practice?track=${encodeURIComponent(path)}`);
    await settled();

    expect(latest().folder).toBe(folder);
    expect(screen.queryByRole('heading', { level: 3, name })).not.toBeNull();
    expect(screen.queryByText(key)).not.toBeNull();
    expect(screen.queryByText(`${value.tempo} BPM`)).not.toBeNull();
    expect(screen.queryByText(/Playback comes later/)).not.toBeNull();
    expect(screen.queryByText('200 BPM')).toBeNull();
  },
);

test.each<[string, TrackListing]>([
  ['the file is gone', folderOf('a', [audio('other.mp3')])],
  ['the folder is gone', { status: 'not-found', root: 'tracks' }],
  ['the track folder is gone', { status: 'no-root', root: 'tracks' }],
  ['only its sidecar is left', folderOf('a', [sidecar('song.json', meta('A', 'major', 96))])],
])('issue 4 AC20: when %s the view says so and links to the Library', async (_, listing) => {
  answer = () => listing;
  show('/practice?track=a/song.mp3');
  await settled();

  expect(screen.queryByText(/could not be found/)?.textContent).toContain('a/song.mp3');
  expect(libraryLink()?.getAttribute('href')).toBe('/library');
  expect(screen.queryByText(/BPM|Playback/)).toBeNull();
});

test.each<[string, ListedFile[]]>([
  ['missing', []],
  ['invalid', [sidecar('song.json', {})]],
  ['unreadable', [{ name: 'song.json', size: 2, error: 'EACCES' }]],
])('issue 4 AC20: a %s sidecar is explained, with a Library link', async (_, files) => {
  answer = () => folderOf('', [audio('song.mp3'), ...files]);
  show('/practice?track=song.mp3');
  await settled();

  expect(screen.queryByText(/cannot be opened/)).not.toBeNull();
  expect(screen.getAllByText(/^song\.json: /).length).toBeGreaterThan(0);
  expect(libraryLink()?.getAttribute('href')).toBe('/library');
  expect(screen.queryByText(/BPM|Playback/)).toBeNull();
});

test('issue 4 AC20: a failed request offers to try again and keeps focus in the view', async () => {
  show('/practice?track=song.mp3');
  await act(async () => latest().fail());

  expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
  expect(libraryLink()?.getAttribute('href')).toBe('/library');
  const button = screen.getByRole('button', { name: 'Try again' });
  button.focus();

  fireEvent.click(button);

  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
  expect(loading()).not.toBeNull();
  await act(async () =>
    latest().reply(folderOf('', [audio('song.mp3'), sidecar('song.json', meta('E', 'minor', 70))])),
  );
  expect(screen.queryByText('70 BPM')).not.toBeNull();
});

test('issue 4 AC18: unmounting aborts the request', () => {
  const { unmount } = show('/practice?track=song.mp3');
  expect(latest().signal.aborted).toBe(false);

  unmount();

  expect(requests.every((request) => request.signal.aborted)).toBe(true);
});
