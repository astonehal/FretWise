import { mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { libraryUrl, practiceUrl } from '../src/lib/trackPath';
import { TRACK_DIR } from './trackDir';
import { label, sidecar, startServer, trackFolder } from './trackFixtures';

// Every test fails on console errors and uncaught page errors. A test that breaks the server on
// purpose pushes the messages it expects.
const test = base.extend<{ expectedErrors: RegExp[] }>({
  expectedErrors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      const expected: RegExp[] = [];
      context.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      context.on('weberror', (webError) => errors.push(webError.error().message));
      await use(expected);
      expect(errors.filter((error) => !expected.some((pattern) => pattern.test(error)))).toEqual(
        [],
      );
    },
    { auto: true },
  ],
});

const heading = (page: Page) => page.getByRole('heading', { level: 2 });
const folderRows = (page: Page) =>
  page.getByRole('list', { name: 'Folders' }).getByRole('listitem');
const trackRows = (page: Page) => page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');
const row = (page: Page, fileName: string) => trackRows(page).filter({ hasText: fileName });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const navLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });
const emptyState = (page: Page) => page.getByText('No tracks here yet.');
const tryAgain = (page: Page) => page.getByRole('button', { name: 'Try again' });
const rootAddress = /\/library$/;

/** Marks the document, so that a reload can be told apart from a change of view. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { marker: 'kept' }));
const readMark = (page: Page) => page.evaluate(() => (window as { marker?: string }).marker);

/** Presses Tab until `target` has focus, as a keyboard user would. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) break;
  }
  await expect(target).toBeFocused();
}

async function expectPractice(page: Page, name: string, key: string, tempo: string) {
  await expect(heading(page)).toHaveText('Practice');
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(name);
  await expect(page.getByText(key, { exact: true })).toBeVisible();
  await expect(page.getByText(tempo, { exact: true })).toBeVisible();
  await expect(page.getByText('Playback comes later.')).toBeVisible();
}

test('issue 4 AC1 AC2 AC5 AC15 AC16: a folder lists its folders, then its tracks', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  for (const sub of ['Set 10', 'set 2', 'Alpha']) folder.mkdir(sub);
  folder.write('.cache/inside.mp3');
  for (const file of [
    'Track 10.mp3',
    'track 2.wav',
    'c.flac',
    'd.OGG',
    'e.opus',
    'f.M4A',
    'g.aac',
  ]) {
    folder.write(file);
  }
  for (const file of ['.hidden.mp3', 'notes.txt', 'cover.jpg']) folder.write(file);
  folder.write('lonely.json', sidecar('C', 'major', 80));
  folder.write('zz.mp3');
  folder.write('zz.json', sidecar('A', 'major', 96, { title: 'Alpha song' }));
  folder.write('minor.mp3');
  folder.write('minor.json', sidecar('F#', 'minor', 92.5));

  await page.goto(libraryUrl(folder.name));

  await expect(folderRows(page)).toHaveText(['Alpha', 'set 2', 'Set 10']);
  await expect(trackRows(page)).toHaveText([
    /zz\.mp3/,
    /c\.flac/,
    /d\.OGG/,
    /e\.opus/,
    /f\.M4A/,
    /g\.aac/,
    /minor\.mp3/,
    /track 2\.wav/,
    /Track 10\.mp3/,
  ]);
  const lastFolder = (await folderRows(page).last().boundingBox())!;
  const firstTrack = (await trackRows(page).first().boundingBox())!;
  expect(lastFolder.y + lastFolder.height).toBeLessThanOrEqual(firstTrack.y);

  for (const [file, texts] of [
    ['zz.mp3', ['Alpha song', 'zz.mp3', 'A major', '96 BPM']],
    ['minor.mp3', ['minor', 'minor.mp3', 'F# minor', '92.5 BPM']],
  ] as const) {
    for (const text of texts) {
      await expect(row(page, file).getByText(text, { exact: true })).toBeVisible();
    }
  }
});

test('issue 4 AC1 AC16: two files sharing a sidecar are two rows, in file order', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('song.wav');
  folder.write('song.mp3');
  folder.write('song.json', sidecar('G', 'major', 110, { title: 'Song' }));

  await page.goto(libraryUrl(folder.name));

  await expect(trackRows(page)).toHaveText([
    /Song.*song\.mp3.*110 BPM/,
    /Song.*song\.wav.*110 BPM/,
  ]);
});

test('issue 4 AC3: a track opens by mouse and by keyboard without a reload', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('one & #1.mp3');
  folder.write('one & #1.json', sidecar('A', 'major', 96, { title: 'First' }));
  folder.write('two + 50%.wav');
  folder.write('two + 50%.json', sidecar('D', 'minor', 141.5));
  await page.goto(libraryUrl(folder.name));
  await expect(trackRows(page)).toHaveCount(2);
  await mark(page);

  await row(page, 'one & #1.mp3').getByRole('link').click();

  await expect(page).toHaveURL(practiceUrl(`${folder.name}/one & #1.mp3`));
  await expectPractice(page, 'First', 'A major', '96 BPM');
  await page.goBack();
  await tabTo(page, row(page, 'two + 50%.wav').getByRole('link'));
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(practiceUrl(`${folder.name}/two + 50%.wav`));
  await expectPractice(page, 'two + 50%', 'D minor', '141.5 BPM');
  expect(await readMark(page)).toBe('kept');
});

test('issue 4 AC5 AC6: folders open by mouse and keyboard, with up and root', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('Outer & co/Inner #2/deep.mp3');
  folder.write('Outer & co/outer.mp3');
  await page.goto(libraryUrl(folder.name));

  await link(page, 'Outer & co').click();
  await expect(trackRows(page)).toHaveText([/outer\.mp3/]);
  await expect(page.getByText(`${folder.name}/Outer & co`, { exact: true })).toBeVisible();
  await tabTo(page, link(page, 'Inner #2'));
  await page.keyboard.press('Enter');

  await expect(trackRows(page)).toHaveText([/deep\.mp3/]);
  await expect(page.getByText(`${folder.name}/Outer & co/Inner #2`, { exact: true })).toBeVisible();
  // The folder link removed itself, so focus moves to the heading.
  await expect(heading(page)).toBeFocused();

  await link(page, 'Up one level').click();
  await expect(trackRows(page)).toHaveText([/outer\.mp3/]);
  await tabTo(page, link(page, 'Root'));
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(rootAddress);
  await expect(link(page, folder.name)).toBeVisible();
  await expect(link(page, 'Up one level')).toHaveCount(0);
  await expect(link(page, 'Root')).toHaveCount(0);
});

test('issue 4 AC7: reload and Back and Forward show the folder in the address', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('a/b/in-b.mp3');
  folder.write('a/in-a.mp3');
  await page.goto(libraryUrl(`${folder.name}/a/b`));
  await expect(trackRows(page)).toHaveText([/in-b\.mp3/]);

  await link(page, 'Up one level').click();
  await expect(trackRows(page)).toHaveText([/in-a\.mp3/]);
  await page.reload();
  await expect(trackRows(page)).toHaveText([/in-a\.mp3/]);

  await page.goBack();
  await expect(page).toHaveURL(libraryUrl(`${folder.name}/a/b`));
  await expect(trackRows(page)).toHaveText([/in-b\.mp3/]);
  await page.goForward();
  await expect(page).toHaveURL(libraryUrl(`${folder.name}/a`));
  await expect(trackRows(page)).toHaveText([/in-a\.mp3/]);
});

test('issue 4 AC4 AC13 AC14: bad rows are marked, explained and cannot be opened', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('five.mp3');
  folder.write(
    'five.json',
    '{"version":2,"key":{"tonic":"H","mode":"dorian"},"tempo":1,"extra":true}',
  );
  folder.write('six.mp3');
  folder.write(
    'six.json',
    '{"version":2,"key":{"tonic":"H","mode":"dorian"},"tempo":1,"extra":true,"title":""}',
  );
  folder.write('text.mp3');
  folder.write('text.json', 'not json');
  folder.write('bare.mp3');
  folder.write('good.mp3');
  folder.write('good.json', sidecar('E', 'minor', 70));
  await page.goto(libraryUrl(folder.name));
  await expect(trackRows(page)).toHaveCount(5);

  for (const [file, more] of [
    ['five.mp3', 'and 2 more'],
    ['six.mp3', 'and 3 more'],
  ]) {
    const bad = row(page, file);
    await expect(bad.getByText('Error', { exact: true })).toBeVisible();
    await expect(bad.getByText(new RegExp(`^${file.replace('.mp3', '')}\\.json: `))).toHaveCount(3);
    await expect(bad.getByText(more, { exact: true })).toBeVisible();
  }
  await expect(row(page, 'text.mp3').getByText(/^text\.json: not valid JSON/)).toBeVisible();
  await expect(row(page, 'text.mp3').getByText(/more$/)).toHaveCount(0);
  await expect(row(page, 'bare.mp3').getByText('No metadata', { exact: true })).toBeVisible();
  await expect(row(page, 'bare.mp3').getByText(/^bare\.json: /)).toBeVisible();
  for (const file of ['five.mp3', 'six.mp3', 'text.mp3', 'bare.mp3']) {
    await expect(row(page, file)).not.toContainText('BPM');
    await expect(row(page, file).getByRole('link')).toHaveCount(0);
    await row(page, file).click();
    await row(page, file).getByText(file, { exact: true }).click();
  }
  await expect(page).toHaveURL(libraryUrl(folder.name));
  await expect(heading(page)).toHaveText('Library');
  await expect(row(page, 'good.mp3')).toContainText('70 BPM');

  // Every stop on a Tab walk of the page: the good row is one, the bad rows are not.
  const stops: string[] = [];
  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        const focused = document.activeElement;
        // The body holds every row's text, so it must not count as a stop on one.
        return focused === document.body ? '' : (focused?.textContent ?? '');
      }),
    );
  }
  expect(stops.some((text) => text.includes('good.mp3'))).toBe(true);
  expect(stops.filter((text) => /(five|six|text|bare)\.mp3/.test(text))).toEqual([]);
  // Positive control: the good row does open.
  await row(page, 'good.mp3').getByRole('link').click();
  await expectPractice(page, 'good', 'E minor', '70 BPM');
});

test('issue 4 AC4: an empty folder says where to add files', async ({ page }, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.mkdir('Holds a folder/Empty one');
  folder.write('Holds a folder/lonely.json', sidecar('A', 'major', 96));

  await page.goto(libraryUrl(`${folder.name}/Holds a folder`));
  await expect(folderRows(page)).toHaveText(['Empty one']);
  await expect(emptyState(page)).toHaveCount(0);
  await link(page, 'Empty one').click();

  await expect(emptyState(page)).toContainText(
    `${label(TRACK_DIR)}/${folder.name}/Holds a folder/Empty one`,
  );
  await expect(page.getByRole('list')).toHaveCount(0);
});

test('issue 4 AC8: a refresh shows added, edited and removed files', async ({ page }, testInfo) => {
  const folder = trackFolder(testInfo);
  await page.goto(libraryUrl(folder.name));
  await expect(emptyState(page)).toBeVisible();

  folder.write('new.mp3');
  folder.write('new.json', sidecar('A', 'major', 96));
  folder.mkdir('New folder');
  await page.reload();
  await expect(folderRows(page)).toHaveText(['New folder']);
  await expect(trackRows(page)).toHaveText([/new\.mp3.*A major.*96 BPM/]);

  folder.write('new.json', sidecar('B', 'minor', 120));
  await page.reload();
  await expect(trackRows(page)).toHaveText([/new\.mp3.*B minor.*120 BPM/]);

  folder.remove('new.mp3');
  folder.remove('New folder');
  await page.reload();
  await expect(emptyState(page)).toBeVisible();
});

test('issue 4 AC9: a loading status shows, not the empty state, until the reply', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/tracks*', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto(libraryUrl(folder.name));

  await expect(page.getByRole('status')).toHaveText('Loading tracks...');
  await expect(emptyState(page)).toHaveCount(0);
  release();
  await expect(emptyState(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('issue 4 AC10 AC4 AC6: a missing track folder is named, then found once made', async ({
  page,
}, testInfo) => {
  const dir = testInfo.outputPath('absent-tracks');
  const server = await startServer(testInfo.project.name, dir, testInfo.outputPath('vite'));
  try {
    await page.goto(`${server.url}/library`);
    await expect(page.getByText('There is no track folder yet.')).toContainText(`${label(dir)}/`);
    await expect(emptyState(page)).toHaveCount(0);

    mkdirSync(dir);
    await page.reload();
    await expect(emptyState(page)).toContainText(`${label(dir)}/`);
    await expect(link(page, 'Up one level')).toHaveCount(0);
    await expect(link(page, 'Root')).toHaveCount(0);

    writeFileSync(path.join(dir, 'first.mp3'), 'placeholder');
    await page.reload();
    await expect(trackRows(page)).toHaveText([/first\.mp3/]);
  } finally {
    await server.close();
  }
});

test('issue 4 AC11: a stopped server gives an error state', async ({
  page,
  expectedErrors,
}, testInfo) => {
  const dir = testInfo.outputPath('tracks');
  mkdirSync(dir);
  writeFileSync(path.join(dir, 'a.mp3'), 'placeholder');
  const server = await startServer(testInfo.project.name, dir, testInfo.outputPath('vite'));
  try {
    await page.goto(`${server.url}/library`);
    await expect(trackRows(page)).toHaveCount(1);
  } finally {
    // The dev client's socket and the listing request are both refused from here on.
    expectedErrors.push(/net::ERR_CONNECTION_REFUSED/);
    await server.close();
  }

  await navLink(page, 'Review').click();
  await navLink(page, 'Library').click();

  await expect(page.getByRole('alert')).toHaveText('The track list could not be loaded.');
  await expect(emptyState(page)).toHaveCount(0);
  await tryAgain(page).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('issue 4 AC11: "Try again" loads the list after a failed request', async ({
  page,
  expectedErrors,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('a.mp3');
  expectedErrors.push(/net::ERR_FAILED/);
  await page.route('**/api/tracks*', (route) => route.abort('failed'));
  await page.goto(libraryUrl(folder.name));
  await expect(page.getByRole('alert')).toBeVisible();

  await page.unroute('**/api/tracks*');
  await tabTo(page, tryAgain(page));
  await page.keyboard.press('Enter');

  await expect(trackRows(page)).toHaveText([/a\.mp3/]);
  await expect(heading(page)).toBeFocused();
});

test('issue 4 AC11: an unreadable track folder gives an error state, then recovers', async ({
  page,
  expectedErrors,
}, testInfo) => {
  // A junction to itself: reading it fails with ELOOP, so the server answers 500.
  const dir = testInfo.outputPath('loop');
  symlinkSync(dir, dir, 'junction');
  expectedErrors.push(/status of 500/);
  const server = await startServer(testInfo.project.name, dir, testInfo.outputPath('vite'));
  try {
    await page.goto(`${server.url}/library`);
    await expect(page.getByRole('alert')).toHaveText('The track list could not be loaded.');

    rmSync(dir);
    mkdirSync(dir);
    await tryAgain(page).click();
    await expect(emptyState(page)).toBeVisible();
  } finally {
    await server.close();
  }
});

test('issue 4 AC12: an unknown folder says so and offers the root', async ({ page }, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.mkdir('Real');

  for (const missing of [`${folder.name}/gone`, `${folder.name}/real`, '..']) {
    await page.goto(libraryUrl(missing));
    await expect(page.getByText('This folder does not exist.')).toBeVisible();
    await link(page, 'Go to the root').click();

    await expect(page).toHaveURL(rootAddress);
    await expect(link(page, folder.name)).toBeVisible();
  }
});

test('issue 4 AC12: Enter on "Up one level" to a renamed folder focuses the heading', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.mkdir('a/b');
  await page.goto(libraryUrl(`${folder.name}/a/b`));
  await expect(emptyState(page)).toBeVisible();
  renameSync(path.join(folder.dir, 'a'), path.join(folder.dir, 'renamed'));

  await tabTo(page, link(page, 'Up one level'));
  await page.keyboard.press('Enter');

  await expect(page.getByText('This folder does not exist.')).toBeVisible();
  await expect(heading(page)).toBeFocused();
});

test('issue 4 AC17: the Library nav link returns to the folder, the logo to the root', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('kept/k.mp3');
  await page.goto(libraryUrl(folder.name));
  await link(page, 'kept').click();
  await expect(trackRows(page)).toHaveCount(1);

  for (const other of ['Review', 'Practice']) {
    await navLink(page, other).click();
    await expect(heading(page)).toHaveText(other);
    await navLink(page, 'Library').click();
    await expect(page).toHaveURL(libraryUrl(`${folder.name}/kept`));
    await expect(trackRows(page)).toHaveText([/k\.mp3/]);
  }

  await link(page, 'OffTab').click();
  await expect(page).toHaveURL(rootAddress);
  await navLink(page, 'Review').click();
  await navLink(page, 'Library').click();
  await expect(page).toHaveURL(rootAddress);
});

test('issue 4 AC18 AC19: Practice keeps its track, and says when there is none', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('sub/kept.mp3');
  folder.write('sub/kept.json', sidecar('Bb', 'major', 133));
  for (const address of ['/practice', '/practice?track=']) {
    await page.goto(address);
    await expect(page.getByText('No track is selected.')).toBeVisible();
    await link(page, 'Go to the Library').click();
    await expect(page).toHaveURL(rootAddress);
  }
  await page.goto(libraryUrl(`${folder.name}/sub`));
  await row(page, 'kept.mp3').getByRole('link').click();
  await expectPractice(page, 'kept', 'Bb major', '133 BPM');

  await page.reload();
  await expectPractice(page, 'kept', 'Bb major', '133 BPM');
  await navLink(page, 'Review').click();
  await navLink(page, 'Practice').click();
  await expect(page).toHaveURL(practiceUrl(`${folder.name}/sub/kept.mp3`));
  await expectPractice(page, 'kept', 'Bb major', '133 BPM');
});

test('issue 4 AC20: a track that is missing or no longer loads says so', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('t.mp3');
  folder.write('t.json', sidecar('C', 'major', 100));
  const address = practiceUrl(`${folder.name}/t.mp3`);
  const expectLibraryLink = async (message: string | RegExp) => {
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText(/BPM|Playback/)).toHaveCount(0);
    await link(page, 'Go to the Library').click();
    await expect(page).toHaveURL(rootAddress);
  };
  await page.goto(address);
  await expectPractice(page, 't', 'C major', '100 BPM');

  folder.write('t.json', '{}');
  await page.goto(address);
  await expect(page.getByText(/^t\.json: /).first()).toBeVisible();
  await expectLibraryLink(/cannot be opened/);

  folder.remove('t.json');
  await page.goto(address);
  await expectLibraryLink(/cannot be opened/);

  folder.remove('t.mp3');
  await page.goto(address);
  await expectLibraryLink(`The track ${folder.name}/t.mp3 could not be found.`);

  await page.goto(practiceUrl(`${folder.name}/gone/t.mp3`));
  await expectLibraryLink(/could not be found/);
});

/** node:http sends the path as written; a browser would tidy ".." away first. */
function rawGet(baseURL: string, url: string): Promise<{ status: number; body: string }> {
  const { hostname, port } = new URL(baseURL);
  return new Promise((resolve, reject) => {
    http
      .get({ host: hostname, port, path: url, agent: false }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => (body += chunk));
        response.on('end', () => resolve({ status: response.statusCode!, body }));
      })
      .on('error', reject);
  });
}

test('issue 4 AC21: nothing outside the track folder is listed or returned', async ({
  baseURL,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('inside.mp3');
  // A folder beside the track folder, holding what must not be reachable.
  const outside = path.join(os.tmpdir(), `offtab-outside-${folder.name}`);
  const secret = `SECRET-${folder.name}`;
  mkdirSync(outside, { recursive: true });
  writeFileSync(path.join(outside, `${secret}.mp3`), secret);
  writeFileSync(path.join(outside, `${secret}.json`), secret);
  const junction = path.join(folder.dir, 'link');
  symlinkSync(outside, junction, 'junction');
  const beside = path.basename(outside);

  try {
    // Positive control: the same request shape lists what is inside, and only that.
    const good = await rawGet(baseURL!, `/api/tracks?folder=${folder.name}`);
    expect(JSON.parse(good.body)).toMatchObject({
      status: 'ok',
      folders: [],
      files: [{ name: 'inside.mp3' }],
    });

    for (const asked of [
      '..',
      '%2e%2e',
      '..%2F',
      `../${beside}`,
      `..%2F${beside}`,
      `%2e%2e%5C${beside}`,
      `${folder.name}/../../${beside}`,
      `${folder.name}/link`,
      `%252e%252e%252F${beside}`,
      encodeURIComponent(outside),
      '%2F',
      'C:%5C',
    ]) {
      const reply = await rawGet(baseURL!, `/api/tracks?folder=${asked}`);
      expect(reply.status).toBe(200);
      expect(JSON.parse(reply.body)).toMatchObject({ status: 'not-found' });
      expect(reply.body).not.toContain('SECRET');
    }

    // No path below the endpoint returns a file.
    for (const url of [
      `/api/tracks/../${beside}/${secret}.mp3`,
      `/api/tracks/..%2F..%2F${beside}%2F${secret}.json`,
      `/api/tracks/${folder.name}/link/${secret}.mp3`,
    ]) {
      expect((await rawGet(baseURL!, url)).body).not.toContain(secret);
    }
  } finally {
    rmSync(junction);
    rmSync(outside, { recursive: true });
  }
});

test('issue 4: a folder of 200 tracks with sidecars lists within 2 seconds', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  for (let n = 1; n <= 200; n += 1) {
    folder.write(`Big/Track ${n}.mp3`);
    folder.write(`Big/Track ${n}.json`, sidecar('A', 'major', 20 + n));
  }
  await page.goto(libraryUrl(folder.name));
  await expect(link(page, 'Big')).toBeVisible();

  const started = Date.now();
  await link(page, 'Big').click();
  await expect(trackRows(page)).toHaveCount(200);
  const elapsed = Date.now() - started;

  await expect(trackRows(page).last()).toContainText('220 BPM');
  testInfo.annotations.push({ type: 'listing time', description: `${elapsed} ms` });
  console.log(`200 tracks listed in ${elapsed} ms (${testInfo.project.name})`);
  expect(elapsed).toBeLessThan(2000);
});

test('issue 4 AC2 AC4 AC5 AC13: long names and messages do not widen the page', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  const long = `long-${'unbroken'.repeat(20)}`;
  folder.mkdir(long);
  folder.write(`${long}.mp3`);
  folder.write(`${long}.json`, sidecar('A', 'major', 96));
  folder.write('broken.mp3');
  folder.write('broken.json', `{"${'x'.repeat(200)}": 1}`);
  folder.write('bare.mp3');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(libraryUrl(folder.name));
  await expect(trackRows(page)).toHaveCount(3);
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

  expect(await overflow()).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('library.png'), fullPage: true });
  await row(page, `${long}.mp3`).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(long);
  expect(await overflow()).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('practice.png'), fullPage: true });
});

test('issue 4 AC1 AC3 AC5 AC7 AC18: awkward names survive opening, reload and Back', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  const sub = "It's 100% #1 & more + %41 = [x]; ünï 日本";
  const first = "Rock 'n' roll %20 +1 #2 & co = é 🎸.MP3";
  const second = 'a%2Fb 50% off.Flac';
  folder.write(`${sub}/${first}`);
  folder.write(
    `${sub}/Rock 'n' roll %20 +1 #2 & co = é 🎸.json`,
    sidecar('Eb', 'minor', 88, { title: 'Ünï "quoted" <b> & more' }),
  );
  folder.write(`${sub}/${second}`);
  folder.write(`${sub}/a%2Fb 50% off.json`, sidecar('G', 'major', 204));
  await page.goto(libraryUrl(folder.name));

  await link(page, sub).click();
  await expect(trackRows(page)).toHaveCount(2);
  await expect(page.getByText(`${folder.name}/${sub}`, { exact: true })).toBeVisible();
  await page.reload();
  await expect(trackRows(page)).toHaveCount(2);

  for (const [file, name, key, tempo] of [
    [first, 'Ünï "quoted" <b> & more', 'Eb minor', '88 BPM'],
    [second, 'a%2Fb 50% off', 'G major', '204 BPM'],
  ]) {
    await row(page, file).getByRole('link').click();
    await expect(page).toHaveURL(practiceUrl(`${folder.name}/${sub}/${file}`));
    await expectPractice(page, name, key, tempo);
    await page.reload();
    await expectPractice(page, name, key, tempo);
    await page.goBack();
    await expect(page).toHaveURL(libraryUrl(`${folder.name}/${sub}`));
    await expect(trackRows(page)).toHaveCount(2);
  }
});

test('issue 4 AC4: three problems show in full, a fourth is counted, and too large is an error', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  const three = { version: 2, key: { tonic: 'H', mode: 'major' }, tempo: 1 };
  folder.write('three.mp3');
  folder.write('three.json', JSON.stringify(three));
  folder.write('four.mp3');
  folder.write('four.json', JSON.stringify({ ...three, extra: true }));
  folder.write('huge.mp3');
  folder.write('huge.json', sidecar('A', 'major', 96) + ' '.repeat(1_048_576));
  folder.write('fine.mp3');
  folder.write('fine.json', sidecar('A', 'major', 96));
  await page.goto(libraryUrl(folder.name));
  await expect(trackRows(page)).toHaveCount(4);

  const problems = (file: string) =>
    row(page, file).getByText(new RegExp(`^${file.replace('.mp3', '')}\\.json: `));
  await expect(problems('three.mp3')).toHaveCount(3);
  await expect(row(page, 'three.mp3').getByText(/more$/)).toHaveCount(0);
  await expect(problems('four.mp3')).toHaveCount(3);
  await expect(row(page, 'four.mp3').getByText('and 1 more', { exact: true })).toBeVisible();
  await expect(problems('huge.mp3')).toHaveText(/too large/);
  for (const file of ['three.mp3', 'four.mp3', 'huge.mp3']) {
    await expect(row(page, file).getByText('Error', { exact: true })).toBeVisible();
    await expect(row(page, file)).not.toContainText(/BPM|major/);
    await expect(row(page, file).getByRole('link')).toHaveCount(0);
  }
  await expect(row(page, 'fine.mp3').getByRole('link')).toContainText('96 BPM');
});

test('issue 4 AC16: tracks with the same name are ordered by file name, by number', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  for (const [file, title] of [
    ['zero', 'same'],
    ['take10', 'Same'],
    ['take2', 'SAME'],
  ]) {
    folder.write(`${file}.mp3`);
    folder.write(`${file}.json`, sidecar('A', 'major', 96, { title }));
  }

  await page.goto(libraryUrl(folder.name));

  await expect(trackRows(page)).toHaveText([/take2\.mp3/, /take10\.mp3/, /zero\.mp3/]);
});

test('issue 4 AC17 AC18 AC19: the nav links return to the latest folder and track until a reload', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('one/a.mp3');
  folder.write('one/a.json', sidecar('A', 'major', 90));
  folder.write('two/deeper/b.mp3');
  folder.write('two/deeper/b.json', sidecar('B', 'minor', 150));
  await page.goto(libraryUrl(folder.name));

  // Nothing selected yet: the nav link says so.
  await navLink(page, 'Practice').click();
  await expect(page.getByText('No track is selected.')).toBeVisible();
  await navLink(page, 'Library').click();

  await link(page, 'one').click();
  await row(page, 'a.mp3').getByRole('link').click();
  await expectPractice(page, 'a', 'A major', '90 BPM');
  await navLink(page, 'Library').click();
  await expect(page).toHaveURL(libraryUrl(`${folder.name}/one`));

  await link(page, 'Up one level').click();
  await link(page, 'two').click();
  await link(page, 'deeper').click();
  await row(page, 'b.mp3').getByRole('link').click();
  await expectPractice(page, 'b', 'B minor', '150 BPM');
  await navLink(page, 'Review').click();
  await tabTo(page, navLink(page, 'Library'));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(libraryUrl(`${folder.name}/two/deeper`));
  await expect(trackRows(page)).toHaveText([/b\.mp3/]);
  await navLink(page, 'Practice').click();
  await expect(page).toHaveURL(practiceUrl(`${folder.name}/two/deeper/b.mp3`));
  await expectPractice(page, 'b', 'B minor', '150 BPM');

  await navLink(page, 'Review').click();
  await mark(page);
  await page.reload();
  expect(await readMark(page)).toBeUndefined();
  await navLink(page, 'Practice').click();
  await expect(page).toHaveURL(/\/practice$/);
  await expect(page.getByText('No track is selected.')).toBeVisible();
});

test('issue 4 AC5 AC7: a late reply for a folder already left is ignored', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('slow/from-slow.mp3');
  folder.write('here.mp3');
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let asked = false;
  await page.route(
    (url) => url.searchParams.get('folder') === `${folder.name}/slow`,
    async (route) => {
      asked = true;
      await held;
      // The page has given the request up by now.
      await route.continue().catch(() => {});
    },
  );
  await page.goto(libraryUrl(folder.name));

  await link(page, 'slow').click();
  await expect(page.getByRole('status')).toBeVisible();
  await expect.poll(() => asked).toBe(true);
  await link(page, 'Up one level').click();
  await expect(trackRows(page)).toHaveText([/here\.mp3/]);
  release();
  // A later round trip for the same folder: the held reply has had its chance to arrive.
  await page.evaluate(
    (slow) => fetch(`/api/tracks?${new URLSearchParams({ folder: slow })}`).then((r) => r.text()),
    `${folder.name}/slow`,
  );

  await expect(page).toHaveURL(libraryUrl(folder.name));
  await expect(trackRows(page)).toHaveText([/here\.mp3/]);
});

test('issue 4 AC20: an odd Practice address says the track could not be found', async ({
  page,
}, testInfo) => {
  const folder = trackFolder(testInfo);
  folder.write('sub/t.mp3');
  folder.write('sub/t.json', sidecar('C', 'major', 100));
  folder.write('sub/.hidden.mp3');
  folder.write('sub/.hidden.json', sidecar('C', 'major', 100));
  // Positive control: the real address opens.
  await page.goto(practiceUrl(`${folder.name}/sub/t.mp3`));
  await expectPractice(page, 't', 'C major', '100 BPM');

  for (const track of [
    `${folder.name}/sub`,
    `${folder.name}/sub/`,
    `${folder.name}/sub/T.mp3`,
    `${folder.name}/sub/t`,
    `${folder.name}/sub/t.json`,
    `${folder.name}/sub/.hidden.mp3`,
    `${folder.name}/sub/../sub/t.mp3`,
    `${folder.name}\\sub\\t.mp3`,
  ]) {
    await page.goto(practiceUrl(track));
    await expect(page.getByText(`The track ${track} could not be found.`)).toBeVisible();
    await expect(page.getByText(/BPM|Playback/)).toHaveCount(0);
    await expect(link(page, 'Go to the Library')).toBeVisible();
  }

  // Broken percent-encoding, as from a cut-off copy of an address.
  await page.goto('/practice?track=%E0%A4%A');
  await expect(page.getByText(/could not be found/)).toBeVisible();
});
