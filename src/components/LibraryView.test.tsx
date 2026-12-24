import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ListedFile, TrackListing } from '../lib/library';
import { LibraryView } from './LibraryView';

interface Request {
  folder: string;
  signal: AbortSignal;
  reply(listing: TrackListing, status?: number): void;
  fail(): void;
}

let requests: Request[];
/** Answers each request at once when set; otherwise the test answers through `requests`. */
let answer: ((folder: string) => TrackListing) | null;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  history.replaceState(null, '', '/library');
  requests = [];
  answer = null;
  consoleError = vi.spyOn(console, 'error');
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const folder = new URL(url, 'http://localhost').searchParams.get('folder') ?? '';
    return new Promise<Response>((resolve, reject) => {
      // Deliberately deaf to the signal, so that a late reply can be tried.
      const request: Request = {
        folder,
        signal: init.signal!,
        reply: (listing, status = 200) => resolve(Response.json(listing, { status })),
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
const good = (extra: object = {}) => ({
  version: 1,
  key: { tonic: 'A', mode: 'major' },
  tempo: 96,
  ...extra,
});

function folderOf(
  folder: string,
  { folders = [] as string[], files = [] as ListedFile[] } = {},
): TrackListing {
  return { status: 'ok', root: 'tracks', folder, folders, files };
}

function show(address = '/library') {
  history.pushState(null, '', address);
  return render(<LibraryView />, { wrapper: StrictMode });
}

/** The request the view is waiting on; StrictMode makes an earlier one that it aborts. */
const latest = () => requests[requests.length - 1];

const go = (address: string) => {
  history.pushState(null, '', address);
  act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
};

const address = () => `${location.pathname}${location.search}`;
const rows = (list: 'Folders' | 'Tracks') =>
  within(screen.getByRole('list', { name: list })).getAllByRole('listitem');
const link = (name: string | RegExp) => screen.queryByRole('link', { name });
const emptyState = () => screen.queryByText(/No tracks here yet/);
const loading = () => screen.queryByRole('status');

async function settled() {
  await waitFor(() => expect(loading()).toBeNull());
}

test('issue 4 AC9: while loading, a status is shown and the empty state is not', () => {
  show();

  expect(screen.queryByRole('heading', { level: 2, name: 'Library' })).not.toBeNull();
  expect(loading()?.textContent).toContain('Loading');
  expect(emptyState()).toBeNull();
  expect(screen.queryByRole('list')).toBeNull();
});

test('issue 4 AC1: one row for each audio file, below the folders', async () => {
  answer = (folder) =>
    folderOf(folder, {
      folders: ['Rock', 'Blues'],
      files: [audio('b.mp3'), audio('a.wav'), sidecar('a.json', good()), sidecar('x.json', {})],
    });
  show();
  await settled();

  expect(rows('Folders').map((row) => row.textContent)).toEqual(['Blues', 'Rock']);
  expect(rows('Tracks')).toHaveLength(2);
  const [folders, tracks] = screen.getAllByRole('list');
  expect(folders.getAttribute('aria-label')).toBe('Folders');
  expect(folders.compareDocumentPosition(tracks) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(emptyState()).toBeNull();
});

test('issue 4 AC2: a good row is one link with name, file name, key and tempo', async () => {
  answer = (folder) =>
    folderOf(folder, {
      files: [
        audio('slow-blues.mp3'),
        sidecar('slow-blues.json', good({ title: 'Slow blues in A' })),
        audio('minor.ogg'),
        sidecar('minor.json', good({ key: { tonic: 'F#', mode: 'minor' }, tempo: 92.5 })),
      ],
    });
  show();
  await settled();

  const [minor, slow] = rows('Tracks').map((row) => within(row).getByRole('link'));
  for (const text of ['Slow blues in A', 'slow-blues.mp3', 'A major', '96 BPM']) {
    expect(within(slow).queryByText(text)).not.toBeNull();
  }
  for (const text of ['minor', 'minor.ogg', 'F# minor', '92.5 BPM']) {
    expect(within(minor).queryByText(text)).not.toBeNull();
  }
});

test('issue 4 AC3: selecting a row goes to Practice with that track', async () => {
  answer = (folder) =>
    folderOf(folder, { files: [audio('a & b.mp3'), sidecar('a & b.json', good())] });
  show('/library?folder=My%20Songs');
  await settled();

  const row = within(rows('Tracks')[0]).getByRole('link');
  expect(row.getAttribute('href')).toBe('/practice?track=My%20Songs/a%20%26%20b.mp3');
  fireEvent.click(row);

  expect(address()).toBe('/practice?track=My%20Songs/a%20%26%20b.mp3');
});

test('issue 4 AC4: a bad sidecar marks its row and shows 3 lines and a count', async () => {
  answer = (folder) =>
    folderOf(folder, {
      files: [
        audio('bad.mp3'),
        sidecar('bad.json', {
          version: 2,
          key: { tonic: 'H', mode: 'dorian' },
          tempo: 1,
          extra: true,
        }),
        audio('fine.mp3'),
        sidecar('fine.json', good()),
      ],
    });
  show();
  await settled();

  const [bad, fine] = rows('Tracks');
  expect(within(bad).queryByText('Error')).not.toBeNull();
  expect(within(bad).getAllByText(/^bad\.json: /)).toHaveLength(3);
  expect(within(bad).queryByText('and 2 more')).not.toBeNull();
  expect(within(bad).queryByText(/^[A-G][#b]? (major|minor)$|BPM$/)).toBeNull();
  expect(within(bad).queryByRole('link')).toBeNull();
  // The other track lists normally.
  expect(within(fine).queryByText('96 BPM')).not.toBeNull();
  expect(within(fine).queryByText('Error')).toBeNull();
});

test('issue 4 AC4: a short message has no count', async () => {
  answer = (folder) => folderOf(folder, { files: [audio('a.mp3'), sidecar('a.json', {})] });
  show();
  await settled();

  expect(within(rows('Tracks')[0]).getAllByText(/^a\.json: /)).toHaveLength(2);
  expect(screen.queryByText(/more$/)).toBeNull();
});

test('issue 4 AC13: a row without a sidecar says so and names the file to add', async () => {
  answer = (folder) => folderOf(folder, { files: [audio('take.one.mp3')] });
  show();
  await settled();

  const [row] = rows('Tracks');
  expect(within(row).queryByText('No metadata')).not.toBeNull();
  expect(within(row).queryByText(/^take\.one\.json: no sidecar file/)).not.toBeNull();
  expect(within(row).queryByText('Error')).toBeNull();
});

test('issue 4 AC14: error and "no metadata" rows cannot be opened or focused', async () => {
  answer = (folder) =>
    folderOf(folder, {
      files: [
        audio('bad.mp3'),
        sidecar('bad.json', {}),
        audio('bare.mp3'),
        audio('ok.mp3'),
        sidecar('ok.json', good()),
      ],
    });
  show();
  await settled();
  const [bad, bare, ok] = rows('Tracks');
  const length = history.length;

  for (const row of [bad, bare]) {
    expect(row.querySelector('a, button, [tabindex]')).toBeNull();
    expect(row.hasAttribute('tabindex')).toBe(false);
    for (const element of [row, ...row.querySelectorAll('*')]) {
      fireEvent.click(element);
      fireEvent.keyDown(element, { key: 'Enter' });
    }
  }
  expect(address()).toBe('/library');
  expect(history.length).toBe(length);

  // Positive control.
  fireEvent.click(within(ok).getByRole('link'));
  expect(location.pathname).toBe('/practice');
});

test('issue 4 AC4: an empty root folder says where to add files', async () => {
  answer = (folder) => folderOf(folder, { files: [sidecar('lonely.json', {})] });
  show();
  await settled();

  expect(emptyState()?.textContent).toContain('tracks/');
  expect(screen.queryByRole('list')).toBeNull();
});

test('issue 4 AC4: an empty subfolder is named', async () => {
  answer = (folder) => folderOf(folder);
  show('/library?folder=Blues/Slow');
  await settled();

  expect(emptyState()?.textContent).toContain('tracks/Blues/Slow');
});

test('issue 4 AC4: a folder with only subfolders is not empty', async () => {
  answer = (folder) => folderOf(folder, { folders: ['Blues'] });
  show();
  await settled();

  expect(rows('Folders')).toHaveLength(1);
  expect(emptyState()).toBeNull();
});

test('issue 4 AC5: selecting a folder shows its contents', async () => {
  answer = (folder) =>
    folder === ''
      ? folderOf('', { folders: ['C# & more'] })
      : folderOf(folder, { folders: ['Deeper'], files: [audio('in.mp3')] });
  show();
  await settled();

  fireEvent.click(screen.getByRole('link', { name: 'C# & more' }));
  await settled();

  expect(address()).toBe('/library?folder=C%23%20%26%20more');
  expect(latest().folder).toBe('C# & more');
  expect(rows('Tracks')[0].textContent).toContain('in.mp3');
  expect(link('Deeper')?.getAttribute('href')).toBe('/library?folder=C%23%20%26%20more/Deeper');
});

test('issue 4 AC6: the root offers no way up', async () => {
  answer = (folder) => folderOf(folder, { folders: ['Blues'] });
  show();
  await settled();

  expect(link('Up one level')).toBeNull();
  expect(link('Root')).toBeNull();
});

test('issue 4 AC6: a subfolder shows its path, up one level and root', async () => {
  answer = (folder) => folderOf(folder, { files: [audio('a.mp3')] });
  show('/library?folder=Blues/Slow');
  await settled();

  expect(screen.queryByText('Blues/Slow')).not.toBeNull();
  expect(link('Up one level')?.getAttribute('href')).toBe('/library?folder=Blues');
  expect(link('Root')?.getAttribute('href')).toBe('/library');

  fireEvent.click(link('Up one level')!);
  await settled();
  expect(address()).toBe('/library?folder=Blues');
  expect(latest().folder).toBe('Blues');

  fireEvent.click(link('Root')!);
  await settled();
  expect(address()).toBe('/library');
  expect(latest().folder).toBe('');
});

test('issue 4 AC7: the folder shown follows the address', async () => {
  answer = (folder) => folderOf(folder, { files: [audio(`${folder || 'root'}.mp3`)] });
  show('/library?folder=one');
  await settled();
  expect(rows('Tracks')[0].textContent).toContain('one.mp3');

  go('/library?folder=two');
  await settled();

  expect(rows('Tracks')[0].textContent).toContain('two.mp3');
});

test('issue 4 AC10: a missing track folder is named', async () => {
  answer = () => ({ status: 'no-root', root: 'tracks' });
  show();
  await settled();

  expect(screen.queryByText(/There is no track folder/)?.textContent).toContain('tracks/');
  expect(emptyState()).toBeNull();
});

test('issue 4 AC12: an unknown folder is reported with a way to the root', async () => {
  answer = (folder) => (folder === '' ? folderOf('') : { status: 'not-found', root: 'tracks' });
  show('/library?folder=gone');
  await settled();

  expect(screen.queryByText(/This folder does not exist/)).not.toBeNull();
  expect(emptyState()).toBeNull();
  expect(link('Up one level')).toBeNull();
  const root = screen.getByRole('link', { name: 'Go to the root' });

  fireEvent.click(root);
  await settled();
  expect(address()).toBe('/library');
  expect(emptyState()).not.toBeNull();
});

test.each([
  ['a failed connection', (request: Request) => request.fail()],
  ['HTTP 500', (request: Request) => request.reply(folderOf(''), 500)],
])('issue 4 AC11: %s shows an error and "Try again" works', async (_, breakRequest) => {
  show();
  await act(async () => breakRequest(latest()));

  expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
  expect(emptyState()).toBeNull();
  expect(loading()).toBeNull();
  const sent = requests.length;

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(loading()).not.toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(requests).toHaveLength(sent + 1);
  await act(async () => latest().reply(folderOf('', { files: [audio('a.mp3')] })));
  expect(rows('Tracks')).toHaveLength(1);
});

test('issue 4 AC11: "Try again" leaves focus on the view heading', async () => {
  show();
  await act(async () => latest().fail());
  const button = screen.getByRole('button', { name: 'Try again' });
  const heading = screen.getByRole('heading', { level: 2, name: 'Library' });
  button.focus();

  fireEvent.click(button);

  expect(document.activeElement).toBe(heading);
  await act(async () => latest().reply(folderOf('', { files: [audio('a.mp3')] })));
  expect(document.activeElement).toBe(heading);
});

test.each(['Up one level', 'Root'])(
  'issue 4 AC12: focus moves to the heading when "%s" goes with an unknown folder',
  async (name) => {
    show('/library?folder=a/b/c');
    await act(async () => latest().reply(folderOf('a/b/c')));
    // Still loading the next folder, the controls can be focused.
    go('/library?folder=a/b');
    link(name)!.focus();
    expect(document.activeElement).toBe(link(name));

    await act(async () => latest().reply({ status: 'not-found', root: 'tracks' }));

    expect(link(name)).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
  },
);

test('issue 4 AC12: an unknown folder leaves focus alone if no control of it had it', async () => {
  show('/library?folder=a');

  await act(async () => latest().reply({ status: 'not-found', root: 'tracks' }));

  expect(document.activeElement).toBe(document.body);
});

test.each([
  ['an error', (request: Request) => request.fail()],
  ['a missing track folder', (request: Request) => request.reply({ status: 'no-root', root: 't' })],
])('issue 4 AC11: %s keeps the focused "Up one level" in place', async (_, settle) => {
  show('/library?folder=a/b');
  link('Up one level')!.focus();
  const focused = document.activeElement;

  await act(async () => settle(latest()));

  expect(loading()).toBeNull();
  expect(document.activeElement).toBe(focused);
});

test('issue 4 AC9: unmounting aborts the request', () => {
  const { unmount } = show();
  const request = latest();
  expect(request.signal.aborted).toBe(false);

  unmount();

  expect(requests.every((made) => made.signal.aborted)).toBe(true);
});

test('issue 4 AC7: a folder change aborts the old request and ignores its late reply', async () => {
  show('/library?folder=old');
  const old = latest();
  go('/library?folder=new');

  expect(old.signal.aborted).toBe(true);
  await act(async () => latest().reply(folderOf('new', { files: [audio('new.mp3')] })));
  await act(async () => old.reply(folderOf('old', { files: [audio('old.mp3')] })));

  expect(rows('Tracks').map((row) => row.textContent)).toEqual([
    expect.stringContaining('new.mp3'),
  ]);
  expect(loading()).toBeNull();
});

test('issue 4 AC9: coming back to a folder loads it afresh', async () => {
  show('/library?folder=a');
  await act(async () => latest().reply(folderOf('a', { files: [audio('stale.mp3')] })));
  go('/library?folder=b');

  go('/library?folder=a');

  expect(loading()).not.toBeNull();
  expect(screen.queryByRole('list')).toBeNull();
});
