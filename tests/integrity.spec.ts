import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

// Runs after every other test: the ledger must balance to the credit.
test('money integrity: every balance and every pot adds up', () => {
  // Like `npm run qa:ledger`: read DATABASE_URL from .env.local when it isn't exported.
  const out = execFileSync('node', ['--env-file-if-exists=.env.local', 'scripts/check-ledger.mjs'], { encoding: 'utf8', env: process.env });
  expect(out).toContain('All checks passed');
});
