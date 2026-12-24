import { defineConfig, devices } from '@playwright/test';
import { TRACK_DIR } from './e2e/trackDir';

// Not the Vite defaults (5173, 4173), so a running server does not break the e2e run. Both commands
// also pass --bypass-lock: Vite otherwise refuses a second dev or preview process for this project.
const devUrl = 'http://127.0.0.1:5174';
const builtUrl = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  forbidOnly: !!process.env.CI,
  // channel 'chromium' is the full browser: the default headless shell never requests the favicon,
  // so it would miss that console error, which Chrome and Edge show.
  projects: [
    {
      name: 'chromium-dev',
      // One at a time: a dev-server page load is about 22 connections against 3 for the built app,
      // and Windows now and then refuses one (ERR_ADDRESS_IN_USE). See docs/2/testing.md.
      workers: 1,
      use: { ...devices['Desktop Chrome'], channel: 'chromium', baseURL: devUrl },
    },
    {
      name: 'chromium-built',
      use: { ...devices['Desktop Chrome'], channel: 'chromium', baseURL: builtUrl },
    },
  ],
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock',
      url: devUrl,
      // Never reused: a server already on the port could be serving the user's tracks/.
      reuseExistingServer: false,
      env: { OFFTAB_TRACKS_DIR: TRACK_DIR },
    },
    {
      // Never reused: a server already on the port could be serving a stale build.
      command:
        'npm run build && npx vite preview --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: builtUrl,
      reuseExistingServer: false,
      env: { OFFTAB_TRACKS_DIR: TRACK_DIR },
    },
  ],
});
