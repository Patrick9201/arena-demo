import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

// Runs after every other test: the ledger must balance to the credit.
test('money integrity: every balance and every pot adds up', () => {
  const out = execFileSync('node', ['scripts/check-ledger.mjs'], { encoding: 'utf8', env: process.env });
  expect(out).toContain('All checks passed');
});
