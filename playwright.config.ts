import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  // Zero retries everywhere: a rerun hides a flake, a failure names it (ADR-0021).
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
    video: 'off',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'chromium-mobile',
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
      },
      // Legacy specs assert desktop geometry/hover behaviour; the mobile
      // project runs only the zero-screenshot telemetry harness.
      testIgnore: [
        'tests/reel-index.spec.ts',
        'tests/ticket-dialog-lock.spec.ts',
        'tests/flash-detection.spec.ts',
        'tests/scroll-detents.spec.ts',
      ],
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
