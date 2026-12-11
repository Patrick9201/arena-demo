import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT || 3100);
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const MOCK_CLAUDE = 'http://localhost:3199';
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
    { name: 'desktop', testDir: './tests/e2e', use: { ...devices['Desktop Chrome'], ...chrome } },
    { name: 'mobile', testDir: './tests/e2e', grep: /@mobile/, use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'integrity', testDir: './tests', testMatch: /integrity\.spec\.ts/, dependencies: ['desktop', 'mobile'] },
    { name: 'smoke', testDir: './tests/smoke' },
  ],
  // Start the built app unless we're pointed at a deployed site.
  // Tests use a fake Claude API (tests/mocks/claude.mjs), never the real one.
  webServer: process.env.BASE_URL
    ? undefined
    : [
        { command: 'node tests/mocks/claude.mjs', url: MOCK_CLAUDE, reuseExistingServer: !process.env.CI },
        {
          command: `npm run start -- -p ${PORT}`,
          url: BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
          env: {
            ADMIN_USERNAMES: process.env.ADMIN_USERNAMES || 'qa_admin',
            ANTHROPIC_BASE_URL: MOCK_CLAUDE,
            ANTHROPIC_API_KEY: 'test-key-not-real',
          },
        },
      ],
});
