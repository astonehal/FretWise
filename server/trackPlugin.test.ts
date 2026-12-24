// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import http, { type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createServer, preview, type PreviewServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { readListing } from './trackLibrary.ts';
import { trackLibrary } from './trackPlugin';

// Passes through, so that one test can hand the server a listing that cannot be serialised.
vi.mock('./trackLibrary.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./trackLibrary.ts')>();
  return { readListing: vi.fn(actual.readListing) };
});

let root: string;
let dev: ViteDevServer;
let built: PreviewServer;

function write(relative: string, content = '') {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

beforeAll(async () => {
  root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'offtab-plugin-')));
  write('index.html', '<!doctype html><title>app</title>');
  write('dist/index.html', '<!doctype html><title>app</title>');
  write('src/main.js', '');
  write('secret.mp3', 'SECRET');
  write('tracks/a.mp3');
  write('tracks/sub/page.html', '<p>not part of the app</p>');
  write('tracks/sub/tsconfig.json', '{}');

  const shared = {
    root,
    configFile: false as const,
    logLevel: 'silent' as const,
    plugins: [trackLibrary({})],
    cacheDir: path.join(root, '.vite'),
  };
  dev = await createServer({ ...shared, server: { host: '127.0.0.1', port: 0 } });
  await dev.listen();
  built = await preview({ ...shared, preview: { host: '127.0.0.1', port: 0 } });
});

afterAll(async () => {
  await dev?.close();
  await built?.close();
  rmSync(root, { recursive: true, force: true });
});

interface Reply {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

/** node:http sends the path and headers as written, which fetch does not. */
function send(
  server: http.Server | object,
  url: string,
  { method = 'GET', headers = {} }: { method?: string; headers?: Record<string, string> } = {},
): Promise<Reply> {
  const { port } = (server as http.Server).address() as AddressInfo;
  return new Promise((resolve, reject) => {
    http
      .request({ host: '127.0.0.1', port, path: url, method, headers, agent: false }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body }));
      })
      .on('error', reject)
      .end();
  });
}

describe.each([
  ['dev', () => dev.httpServer!],
  ['preview', () => built.httpServer],
])('the %s server', (_, server) => {
  test('issue 4 AC1: answers with the listing and the protective headers', async () => {
    const reply = await send(server(), '/api/tracks?folder=');

    expect(reply.status).toBe(200);
    expect(reply.headers['content-type']).toContain('application/json');
    expect(reply.headers['cache-control']).toBe('no-store');
    expect(reply.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(JSON.parse(reply.body)).toEqual({
      status: 'ok',
      root: 'tracks',
      folder: '',
      folders: ['sub'],
      files: [{ name: 'a.mp3', size: 0 }],
    });
    // No folder parameter is the root too.
    expect((await send(server(), '/api/tracks')).body).toBe(reply.body);
  });

  test.each([
    '..',
    '%2e%2e',
    '%2E%2E',
    '..%2F',
    '..%2Fsrc',
    'sub/../..',
    'sub%2F..%2F..',
    '..%5C',
    '%2e%2e%5csrc',
    '%252e%252e',
    '%2F',
    'C:%5C',
    'C%3A%2F',
    '%00',
  ])('issue 4 AC21: folder=%s gets no listing', async (folder) => {
    const reply = await send(server(), `/api/tracks?folder=${folder}`);

    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toEqual({ status: 'not-found', root: 'tracks' });
  });

  test('issue 4 AC11: a listing that cannot be serialised is a 500, and serving goes on', async () => {
    // What JSON.stringify does for a listing over the engine's string limit.
    const tooLong = {
      toJSON() {
        throw new RangeError('Invalid string length');
      },
    };
    vi.mocked(readListing).mockResolvedValueOnce(tooLong as never);
    const unanswered = new Promise<{ status: string; body: string }>((resolve) =>
      setTimeout(() => resolve({ status: 'no reply', body: '' }), 2000),
    );

    const reply = await Promise.race([send(server(), '/api/tracks'), unanswered]);

    expect(reply.status).toBe(500);
    expect(JSON.parse(reply.body)).toEqual({ status: 'error' });
    expect((await send(server(), '/api/tracks')).status).toBe(200);
  });

  test('issue 4 AC21: there is no file route', async () => {
    for (const url of ['/api/tracks/../secret.mp3', '/api/tracks/a.mp3']) {
      const reply = await send(server(), url);
      expect(reply.headers['cross-origin-resource-policy']).toBeUndefined();
      expect(reply.headers['content-type'] ?? '').not.toContain('application/json');
    }
  });

  test('issue 4 AC21: only GET and HEAD are answered', async () => {
    expect((await send(server(), '/api/tracks', { method: 'HEAD' })).status).toBe(200);
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const reply = await send(server(), '/api/tracks', { method });
      expect(reply.status).toBe(405);
      expect(reply.headers.allow).toBe('GET, HEAD');
    }
  });

  test('issue 4 AC21: a foreign Host header is refused', async () => {
    const reply = await send(server(), '/api/tracks', { headers: { host: 'evil.example' } });

    expect(reply.status).toBe(403);
    expect(reply.body).not.toContain('a.mp3');
  });

  test('issue 4 AC21: a foreign Origin is given no CORS permission', async () => {
    const allowed = async (origin: string) =>
      (await send(server(), '/api/tracks', { headers: { origin } })).headers[
        'access-control-allow-origin'
      ];

    expect(await allowed('https://evil.example')).toBeUndefined();
    // Positive control: the default still allows localhost.
    expect(await allowed('http://localhost:9999')).toBe('http://localhost:9999');
  });
});

test('issue 4 AC8: the dev server does not watch the track folder', async () => {
  const watched = () =>
    Object.keys(dev.watcher.getWatched()).map((dir) =>
      path.relative(root, dir).replaceAll('\\', '/'),
    );

  // Positive control: the watcher has scanned the project.
  await expect.poll(watched).toContain('src');
  expect(watched().filter((dir) => dir === 'tracks' || dir.startsWith('tracks/'))).toEqual([]);
});
