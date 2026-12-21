import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30 * 1000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    ...(process.env.CROSS_BROWSER === "1" ? [
      { name: "Firefox", use: { ...devices["Desktop Firefox"] } },
      { name: "WebKit", use: { ...devices["Desktop Safari"] } },
      { name: "Edge", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    ] : []),
    {
      name: 'Chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 30 * 1000,
  },
});
