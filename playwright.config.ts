import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Tests that talk to the database read DATABASE_URL from .env.local, like the app does (#15).
// Values already in the environment (CI) win.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const PORT = Number(process.env.PORT || 3100);
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const MOCK_CLAUDE = 'http://localhost:3199';
const MOCK_XBOX = 'http://localhost:3198';
const chrome = process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {};

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...chrome,
  },
  projects: [
    { name: 'desktop', testDir: './tests/e2e', grepInvert: /@serial/, use: { ...devices['Desktop Chrome'], ...chrome } },
    { name: 'mobile', testDir: './tests/e2e', grep: /@mobile/, grepInvert: /@serial/, use: { ...devices['Pixel 7'], ...chrome } },
    // Tests that act on everyone's data (the admin crawl clicks Void and "X won" on every dispute)
    // run alone after the main suites, so they can't settle other tests' matches (#26).
    { name: 'serial', testDir: './tests/e2e', grep: /@serial/, workers: 1, dependencies: ['desktop', 'mobile'], use: { ...devices['Desktop Chrome'], ...chrome } },
    // Invite-only mode is site-wide, so these run after the main suites.
    { name: 'beta', testDir: './tests/beta', dependencies: ['desktop', 'mobile', 'serial'] },
    { name: 'integrity', testDir: './tests', testMatch: /integrity\.spec\.ts/, dependencies: ['desktop', 'mobile', 'beta'] },
    { name: 'smoke', testDir: './tests/smoke' },
  ],
  // Start the built app unless we're pointed at a deployed site.
  // Tests use a fake Claude API and a fake Xbox sign-in (tests/mocks/), never the real ones.
  webServer: process.env.BASE_URL
    ? undefined
    : [
        { command: 'node tests/mocks/claude.mjs', url: MOCK_CLAUDE, reuseExistingServer: !process.env.CI },
        { command: 'node tests/mocks/xbox.mjs', url: MOCK_XBOX, reuseExistingServer: !process.env.CI },
        {
          command: `npm run start -- -p ${PORT}`,
          url: BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
          env: {
            ADMIN_USERNAMES: [process.env.ADMIN_USERNAMES, process.env.QA_ADMIN || 'qa_admin'].filter(Boolean).join(','),
            ANTHROPIC_BASE_URL: MOCK_CLAUDE,
            ANTHROPIC_API_KEY: 'test-key-not-real',
            XBOX_CLIENT_ID: 'test-xbox-client',
            XBOX_LIVE_AUTH_URL: MOCK_XBOX,
            XBOX_USER_AUTH_URL: MOCK_XBOX,
            XBOX_XSTS_URL: MOCK_XBOX,
          },
        },
      ],
});
