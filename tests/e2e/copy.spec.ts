import { test, expect } from '@playwright/test';

// The demo runs on play credits only. Marketing's rule: no wording that implies cash or betting.
const CASH_WORDS = /\b(get paid|paid|cash|stakes?|pot|wager|bet|payout)\b/i;

test('logged-out home page uses play-credit wording, never cash or betting words @mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('3. Settle up')).toBeVisible();
  // The footer's "no cash value" disclaimer is allowed; the page content is not.
  const body = await page.locator('main').innerText();
  expect(body).not.toMatch(CASH_WORDS);
});
