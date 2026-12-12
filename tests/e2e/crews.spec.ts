import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, PASSWORD, report } from '../helpers';

test('friends form a crew, play inside it, and see standings, credits and rivalries', async ({ browser }) => {
  const a = await newPlayer(browser, 'ka');
  const b = await newPlayer(browser, 'kb');
  const outsider = await newPlayer(browser, 'ko');

  await a.page.goto('/crews');
  await a.page.fill('#name', 'Friday Squad');
  await a.page.getByRole('button', { name: 'Create crew' }).click();
  await expect(a.page.getByRole('heading', { name: 'Friday Squad' })).toBeVisible();
  const crewUrl = a.page.url();

  await b.page.goto(crewUrl);
  await expect(b.page.getByText(/see each other's record and credits/)).toBeVisible();
  await b.page.getByRole('button', { name: 'Join crew' }).click();
  await expect(b.page.getByRole('heading', { name: 'Standings' })).toBeVisible();

  // A crew match counts; a match against someone outside the crew does not.
  const url = await createChallenge(a.page, { to: b.name, stake: 100 });
  await accept(b.page, url);
  await report(b.page, url, 'lost');
  const other = await createChallenge(a.page, { to: outsider.name, stake: 50 });
  await accept(outsider.page, other);
  await report(outsider.page, other, 'lost');

  await a.page.goto(crewUrl);
  const rowA = a.page.getByRole('row', { name: new RegExp(a.name) });
  const rowB = a.page.getByRole('row', { name: new RegExp(b.name) });
  await expect(rowA).toContainText('1–0');
  await expect(rowA).toContainText('+80');
  await expect(rowB).toContainText('0–1');
  await expect(rowB).toContainText('-100');
  await expect(a.page.getByRole('link', { name: /vs .* 1–0|0–1/ })).toHaveCount(1);
  await expect(a.page.getByText(`${a.name} won`)).toHaveCount(1);

  // Outsiders see only the join screen, never the standings.
  await outsider.page.goto(crewUrl);
  await expect(outsider.page.getByRole('heading', { name: 'Standings' })).toHaveCount(0);
  await expect(outsider.page.getByRole('button', { name: 'Join crew' })).toBeVisible();
});

test('a new friend signs up from a crew link and lands back on the crew to join', async ({ browser }) => {
  const a = await newPlayer(browser, 'kc');
  await a.page.goto('/crews');
  await a.page.fill('#name', 'Cornhole Crew');
  await a.page.getByRole('button', { name: 'Create crew' }).click();
  await expect(a.page.getByRole('heading', { name: 'Cornhole Crew' })).toBeVisible();
  const crewUrl = a.page.url();

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(crewUrl);
  await friend.getByRole('link', { name: 'Sign up to join' }).click();
  await friend.fill('#username', `kf_${Date.now().toString(36)}`);
  await friend.fill('#password', PASSWORD);
  await friend.check('input[name=age]');
  await friend.click('button:has-text("Sign up")');
  await expect(friend).toHaveURL(new URL(crewUrl).pathname);
  await friend.getByRole('button', { name: 'Join crew' }).click();
  await expect(friend.getByRole('heading', { name: 'Standings' })).toBeVisible();
});
