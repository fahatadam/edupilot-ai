import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/end-to-end',
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Browser checks exercise a preview build; connected boundaries have unit coverage.
    env: { NEXT_PUBLIC_APP_MODE: 'preview', SITE_URL: 'http://127.0.0.1:3100' },
    command:
      'node apps/web/node_modules/next/dist/bin/next start apps/web --port 3100 --hostname 127.0.0.1',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
