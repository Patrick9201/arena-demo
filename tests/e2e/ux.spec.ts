import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('new players get a Start here card that goes away after their first match @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ga');
  const b = await newPlayer(browser, 'gb');
  await a.page.goto('/');
  await expect(a.page.getByTestId('get-started')).toBeVisible();
  await a.page.getByTestId('get-started').getByRole('link', { name: /Call someone out/ }).click();
  await expect(a.page).toHaveURL(/\/challenges\/new/);

  const url = await createChallenge(a.page, { to: b.name, stake: 20 });
  await accept(b.page, url);
  await a.page.goto('/');
  await expect(a.page.getByTestId('get-started')).toHaveCount(0);
});

test('quick amounts fill the credits box and show what the winner gets @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'qa');
  await a.page.goto('/challenges/new');
  await a.page.getByRole('button', { name: '100', exact: true }).click();
  await expect(a.page.locator('#stake')).toHaveValue('100');
  await expect(a.page.getByTestId('payout-preview')).toContainText('Winner gets 180 cr');
  await a.page.fill('#stake', '600');
  await expect(a.page.getByTestId('payout-preview')).toContainText('Pick 1 to 500');
  await a.page.getByRole('button', { name: '25', exact: true }).click();
  await a.page.selectOption('#game', 'Rocket League');
  await a.page.click('button:has-text("Lock in entry")');
  await expect(a.page).toHaveURL(/\/c\//);
  await expect(a.page.getByText('Entry: 25 credits each')).toBeVisible();
});

test('opponent box suggests people you follow', async ({ browser }) => {
  const a = await newPlayer(browser, 'sa');
  const b = await newPlayer(browser, 'sb');
  await a.page.goto(`/u/${b.name}`);
  await a.page.click('button:has-text("Follow")');
  await expect(a.page.getByRole('button', { name: 'Following' })).toBeVisible();
  await a.page.goto('/challenges/new');
  await expect(a.page.locator(`#opponents option[value="${b.name}"]`)).toHaveCount(1);
});

test('match page says what to do next and updates without a reload @mobile', async ({ browser }) => {
  test.setTimeout(90_000); // waits on up to two 12-second auto-refreshes
  const a = await newPlayer(browser, 'na');
  const b = await newPlayer(browser, 'nb');
  const url = await createChallenge(a.page, { stake: 30 });
  await expect(a.page.getByTestId('match-steps')).toContainText('Waiting for someone to accept');

  await b.page.goto(url);
  await expect(b.page.getByTestId('match-steps')).toContainText('Accept to lock');
  await accept(b.page, url);
  await expect(b.page.getByTestId('match-steps')).toContainText(`Add ${a.name} on Xbox (message them for their gamertag)`);

  // The challenger never reloads: auto-refresh brings in the accept.
  await expect(a.page.getByTestId('match-steps')).toContainText(`Add ${b.name} on Xbox`, { timeout: 30_000 });

  await report(a.page, url, 'won');
  await expect(a.page.getByTestId('match-steps')).toContainText(`Waiting on ${b.name}`);
  await report(b.page, url, 'lost');
  await expect(a.page.getByText(`${a.name} wins`)).toBeVisible({ timeout: 30_000 });
});
