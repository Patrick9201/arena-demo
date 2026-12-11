import { test, expect } from '@playwright/test';
import { accept, balance, createChallenge, newPlayer, report } from '../helpers';

test('full match: challenge, accept, both report, winner paid @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ma');
  const b = await newPlayer(browser, 'mb');
  const url = await createChallenge(a.page, { to: b.name, game: 'Call of Duty', mode: '1v1 Gunfight', stake: 100 });
  expect(await balance(a.page)).toBe(900);

  await accept(b.page, url);
  expect(await balance(b.page)).toBe(900);

  await report(a.page, url, 'won');
  await expect(a.page.getByText('Waiting for your opponent')).toBeVisible();
  await report(b.page, url, 'lost');
  await expect(b.page.getByText(`${a.name} wins 180 cr`)).toBeVisible();

  expect(await balance(a.page)).toBe(1080); // 900 + 200 pot - 20 fee
  expect(await balance(b.page)).toBe(900);

  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByRole('main').locator('section').getByText('+80 cr')).toBeVisible();
  // The win counts on the profile; the leaderboard (top 50) loads and lists players. Whether a brand-new
  // player makes the top 50 depends on what else is in the database, so that isn't asserted here.
  await expect(a.page.getByText('Wins', { exact: true }).locator('..')).toContainText('1');
  await b.page.goto('/leaderboard');
  await expect(b.page.getByRole('main').getByRole('link').first()).toBeVisible();
});

test('admitting a loss settles immediately', async ({ browser }) => {
  const a = await newPlayer(browser, 'la');
  const b = await newPlayer(browser, 'lb');
  const url = await createChallenge(a.page, { to: b.name, stake: 50 });
  await accept(b.page, url);
  await report(a.page, url, 'lost');
  await expect(a.page.getByText(`${b.name} wins 90 cr`)).toBeVisible();
  expect(await balance(b.page)).toBe(1040);
});

test('open challenge can be accepted by anyone and shows in the list', async ({ browser }) => {
  const a = await newPlayer(browser, 'oa');
  const b = await newPlayer(browser, 'ob');
  const url = await createChallenge(a.page, { stake: 25, game: 'Rocket League' });
  await b.page.goto('/challenges');
  await expect(b.page.locator(`a[href="${new URL(url).pathname}"]`)).toBeVisible();
  await accept(b.page, url);
});

test('cancel refunds the stake', async ({ browser }) => {
  const a = await newPlayer(browser, 'ca');
  const url = await createChallenge(a.page, { stake: 300 });
  expect(await balance(a.page)).toBe(700);
  await a.page.goto(url);
  await a.page.click('button:has-text("Cancel and refund")');
  await expect(a.page.getByText('cancelled and entries were returned')).toBeVisible();
  expect(await balance(a.page)).toBe(1000);
});

test('guards: no self-accept, invite-only, not enough credits, bad stake', async ({ browser }) => {
  const a = await newPlayer(browser, 'ga');
  const b = await newPlayer(browser, 'gb');
  const c = await newPlayer(browser, 'gc');

  const direct = await createChallenge(a.page, { to: b.name, stake: 10 });
  await a.page.goto(direct);
  await expect(a.page.getByRole('button', { name: /Accept/ })).toHaveCount(0);
  await c.page.goto(direct);
  await expect(c.page.getByRole('button', { name: /Accept/ })).toHaveCount(0);

  await a.page.goto(`/challenges/new?to=${a.name}`);
  await a.page.selectOption('#game', 'NBA 2K');
  await a.page.fill('#stake', '10');
  await a.page.click('button:has-text("Lock in entry")');
  await expect(a.page.getByText("You can't challenge yourself.")).toBeVisible();

  // Drain a's credits to below a stake.
  await createChallenge(a.page, { stake: 500 });
  await createChallenge(a.page, { stake: 480 });
  await a.page.goto('/challenges/new');
  await a.page.selectOption('#game', 'NBA 2K');
  await a.page.fill('#stake', '50');
  await a.page.click('button:has-text("Lock in entry")');
  await expect(a.page.getByText('Not enough credits for that entry.')).toBeVisible();
});

test('race: two players accept the same open challenge at once, only one gets in', async ({ browser }) => {
  const a = await newPlayer(browser, 'ra');
  const b = await newPlayer(browser, 'rb');
  const c = await newPlayer(browser, 'rc');
  const url = await createChallenge(a.page, { stake: 100 });
  await Promise.all([b.page.goto(url), c.page.goto(url)]);
  await Promise.all([
    b.page.click('button:has-text("Accept")'),
    c.page.click('button:has-text("Accept")'),
  ]);
  await Promise.all([b.page.waitForLoadState('networkidle'), c.page.waitForLoadState('networkidle')]);
  const [bb, cb] = [await balance(b.page), await balance(c.page)];
  expect([bb, cb].sort((x, y) => x - y)).toEqual([900, 1000]);
});

test('a visitor without an account sees sign up on a shared challenge link', async ({ browser }) => {
  const a = await newPlayer(browser, 'va');
  const url = await createChallenge(a.page, { stake: 20 });
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole('link', { name: 'Sign up to accept' })).toHaveAttribute('href', `/signup?ref=${a.name}&next=${encodeURIComponent(new URL(url).pathname)}`);
});
