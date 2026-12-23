import { defineConfig, devices } from '@playwright/test';

// Not the dev default (5173), so a running dev server does not break the e2e run.
const url = 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
  },
});
