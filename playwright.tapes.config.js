import { defineConfig, devices } from '@playwright/test';

/**
 * Dedicated Playwright configuration for Digital Tapes Solo & 4-Player Co-op E2E suite
 * (GitLab #200 & #201). Runs against the isolated in-memory `tapes-e2e-server.cjs`
 * backed by the real `tapeOrchestrator.js` + `theEngine` 1:100sd ruleset.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'tapes-coop.spec.js',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: 'list',
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4179',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'Desktop Chrome',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'node scripts/tapes-e2e-server.cjs',
    url: 'http://127.0.0.1:4179/tapes/tape-01',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
