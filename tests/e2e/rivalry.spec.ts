import { test, expect } from '@playwright/test';
import { accept, balance, createChallenge, newPlayer, report } from '../helpers';

async function playMatch(winner: { page: import('@playwright/test').Page }, loser: { page: import('@playwright/test').Page }, url: string) {
  await accept(loser.page, url);
  await report(loser.page, url, 'lost');
}

test('rivalry series and one-tap rematch at the same credits @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ra');
  const b = await newPlayer(browser, 'rb');
  const url = await createChallenge(a.page, { to: b.name, game: 'NBA 2K', mode: 'Play Now', rules: 'Bo1', stake: 40 });
  await accept(b.page, url);
  await expect(b.page.getByTestId('rivalry')).toContainText('First meeting');
  await report(b.page, url, 'lost');

  await a.page.goto(url);
  await expect(a.page.getByTestId('series-score')).toHaveText('1-0');
  await expect(a.page.getByTestId('rivalry')).toContainText(`${a.name} leads the series 1-0`);

  // The loser runs it back: new challenge to the winner, same game, mode, rules and credits.
  const before = await balance(b.page);
  await b.page.goto(url);
  await b.page.click('button:has-text("Run it back")');
  await b.page.waitForURL((u) => /\/c\/[0-9a-f-]{36}$/.test(u.pathname) && u.href !== url);
  const url2 = b.page.url();
  await b.page.goto(url2);
  await expect(b.page.getByTestId('match-steps')).toContainText(`Waiting for ${a.name} to accept`);
  await expect(b.page.getByText('NBA 2K · Play Now').first()).toBeVisible();
  await expect(b.page.getByText('Entry: 40 credits each')).toBeVisible();
  await expect(b.page.getByText('Bo1', { exact: true })).toBeVisible();
  await expect(b.page.getByText(a.name).first()).toBeVisible();
  expect(await balance(b.page)).toBe(before - 40);

  // b wins the rematch: series is tied.
  await accept(a.page, url2);
  await report(a.page, url2, 'lost');
  await a.page.goto(url2);
  await expect(a.page.getByTestId('rivalry')).toContainText('Series tied 1-1');

  // Profiles show top rivals and the viewer's own record against that player.
  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByTestId('top-rivals')).toContainText(`1-1 in 2 meetings`);
  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByTestId('vs-me')).toContainText('1-1');
});

test('double the credits rematch, and outsiders cannot rematch', async ({ browser }) => {
  const a = await newPlayer(browser, 'da');
  const b = await newPlayer(browser, 'db');
  const c = await newPlayer(browser, 'dc');
  const url = await createChallenge(a.page, { to: b.name, stake: 60 });
  await playMatch(a, b, url);

  await a.page.goto(url);
  await a.page.click('button:has-text("Double the credits")');
  await a.page.waitForURL((u) => u.href !== url);
  await expect(a.page.getByText('Entry: 120 credits each')).toBeVisible();

  // Someone who didn't play sees the series but no rematch buttons.
  await c.page.goto(url);
  await expect(c.page.getByTestId('rivalry')).toBeVisible();
  await expect(c.page.getByRole('button', { name: /Run it back/ })).toHaveCount(0);
});

test('double is capped at the max and hidden when it would not change anything', async ({ browser }) => {
  const a = await newPlayer(browser, 'xa');
  const b = await newPlayer(browser, 'xb');
  const url = await createChallenge(a.page, { to: b.name, stake: 500 });
  await playMatch(a, b, url);
  await a.page.goto(url);
  await expect(a.page.getByRole('button', { name: /Run it back · 500 cr/ })).toBeVisible();
  await expect(a.page.getByRole('button', { name: /Double the credits/ })).toHaveCount(0);
});

test('rematch without enough credits lands on a prefilled form with a clear error @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ea');
  const b = await newPlayer(browser, 'eb');
  const url = await createChallenge(a.page, { to: b.name, stake: 500 });
  await playMatch(a, b, url);
  // b is down to 500 after losing; locking another 500 elsewhere leaves 0.
  await createChallenge(b.page, { stake: 500 });
  await b.page.goto(url);
  await b.page.click('button:has-text("Run it back")');
  await b.page.waitForURL(/\/challenges\/new/);
  await expect(b.page.getByText('Not enough credits for that entry.')).toBeVisible();
  await expect(b.page.locator('#to')).toHaveValue(a.name);
});
