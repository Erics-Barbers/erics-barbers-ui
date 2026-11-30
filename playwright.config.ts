import { defineConfig, devices } from '@playwright/test';

const storageState = process.env.CUSTOMER_E2E_STORAGE_STATE;

export default defineConfig({
  testDir: './e2e/customer',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: storageState
    ? [['./e2e/ci-summary-reporter.ts']]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    storageState,
    trace: storageState ? 'off' : 'retain-on-failure',
    screenshot: storageState ? 'off' : 'only-on-failure',
    video: storageState ? 'off' : 'retain-on-failure',
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
  ],
});
