import { defineConfig, devices } from '@playwright/test';
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
const port = process.env.PORT || '4173';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 30000,
  globalTimeout: 300000,
  use: {
    baseURL: `http://127.0.0.1:${port}${base}/`,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        viewport: { width: 320, height: 740 },
      },
    },
  ],
  webServer: [
    {
      command: 'node scripts/serve.mjs',
      url: `http://127.0.0.1:${port}${base}/`,
      reuseExistingServer: false,
    },
    {
      command: 'node node_modules/tsx/dist/cli.mjs scripts/serve-content-fixture.ts',
      url: `http://127.0.0.1:4174${base}/`,
      timeout: 120000,
      reuseExistingServer: false,
    },
  ],
  reporter: 'list',
});
