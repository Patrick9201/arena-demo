import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('leaderboards by record and by credits won, per game and this week @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'lba');
  const b = await newPlayer(browser, 'lbb');
  // a shares amounts; b keeps them private.
  await a.page.goto('/settings');
  await a.page.getByLabel(/Show credit amounts on my profile/).check();
  await a.page.getByRole('button', { name: 'Save', exact: true }).click();
  await a.page.waitForLoadState('networkidle');

  const url = await createChallenge(a.page, { to: b.name, game: 'Spikeball', stake: 40 });
  await accept(b.page, url);
  await report(b.page, url, 'lost');

  // Record board for one game this week lists both players.
  await a.page.goto('/leaderboard?game=Spikeball&week=1');
  const board = a.page.getByTestId('leaderboard');
  await expect(board.getByRole('link', { name: new RegExp(a.name) })).toContainText('1–0');
  await expect(board.getByRole('link', { name: new RegExp(b.name) })).toContainText('0–1');

  // Credits board: only players who share amounts. a won 40 credits of the other player's entry, minus the fee.
  await a.page.getByRole('link', { name: 'Credits won' }).click();
  await expect(a.page).toHaveURL(/by=credits/);
  await expect(a.page).toHaveURL(/game=Spikeball/);
  await expect(board.getByRole('link', { name: new RegExp(a.name) })).toContainText(/\+\d+ cr/);
  await expect(board.getByRole('link', { name: new RegExp(b.name) })).toHaveCount(0);
});

test('an unknown game filter falls back to all games', async ({ page }) => {
  await page.goto('/leaderboard?game=Roulette&by=credits');
  await expect(page.locator('#game')).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible();
});
