import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestInfo } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { createServer, preview } from 'vite';
import { trackLibrary } from '../server/trackPlugin.ts';
import { TRACK_DIR } from './trackDir';

export const PROJECT_DIR = fileURLToPath(new URL('..', import.meta.url));

/** How the app names a track folder: relative to the project, with "/". */
export const label = (dir: string) => path.relative(PROJECT_DIR, dir).replaceAll('\\', '/');

/** A valid sidecar. */
export const sidecar = (tonic: string, mode: string, tempo: number, extra: object = {}) =>
  JSON.stringify({ version: 1, key: { tonic, mode }, tempo, ...extra });

/** A subfolder of the served track folder that only this test run writes to. */
export function trackFolder(testInfo: TestInfo) {
  const { project, testId, repeatEachIndex, retry } = testInfo;
  const name = `${project.name}-${testId}-${repeatEachIndex}-${retry}`;
  const dir = path.join(TRACK_DIR, name);
  mkdirSync(dir, { recursive: true });
  return {
    name,
    dir,
    /** The audio is placeholder bytes: nothing here plays it. */
    write(relative: string, content = 'placeholder') {
      const file = path.join(dir, relative);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
    },
    mkdir: (relative: string) => mkdirSync(path.join(dir, relative), { recursive: true }),
    remove: (relative: string) => rmSync(path.join(dir, relative), { recursive: true }),
  };
}

/**
 * The same app and plugin on a free port, for a track folder the shared servers cannot have. The
 * built variant serves the dist/ that the shared preview server's command made.
 */
export async function startServer(projectName: string, trackDir: string, cacheDir: string) {
  const shared = {
    root: PROJECT_DIR,
    configFile: false as const,
    logLevel: 'silent' as const,
    plugins: [react(), trackLibrary({ dir: trackDir })],
  };
  const address = { host: '127.0.0.1', port: 0 };
  let server;
  if (projectName === 'chromium-built') {
    server = await preview({ ...shared, preview: address });
  } else {
    server = await createServer({ ...shared, cacheDir, server: address });
    await server.listen();
  }
  const { port } = server.httpServer!.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => server.close() };
}
