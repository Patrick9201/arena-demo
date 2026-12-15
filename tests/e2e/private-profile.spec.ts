import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('a private profile shows the record only to friends, and leaves public boards @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ppa');
  const b = await newPlayer(browser, 'ppb');
  const c = await newPlayer(browser, 'ppc');
  const url = await createChallenge(a.page, { to: b.name, game: 'Pool', stake: 10 });
  await accept(b.page, url);
  await report(b.page, url, 'lost');

  await a.page.goto('/settings');
  await a.page.getByLabel(/Private profile/).check();
  await a.page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(a.page).toHaveURL(new RegExp(`/u/${a.name}`));
  // The owner still sees everything.
  await expect(a.page.getByText('Private profile: only friends see your record and matches.')).toBeVisible();
  await expect(a.page.getByRole('heading', { name: 'Match history' })).toBeVisible();

  // A stranger sees the name and a way to connect, not the record or history.
  await c.page.goto(`/u/${a.name}`);
  await expect(c.page.getByTestId('private-profile')).toBeVisible();
  await expect(c.page.getByRole('heading', { name: 'Match history' })).toHaveCount(0);
  await expect(c.page.getByRole('main').getByRole('button', { name: 'Follow' })).toBeVisible();
  // Their rivalry page is closed to others, open to the two players.
  await c.page.goto(`/r/${a.name}/${b.name}`);
  await expect(c.page.getByTestId('private-profile')).toContainText('This rivalry is private');
  await b.page.goto(`/r/${a.name}/${b.name}`);
  await expect(b.page.getByTestId('rivalry-summary')).toContainText(`${a.name} leads 1-0`);
  // Not on the public leaderboard.
  await c.page.goto('/leaderboard?game=Pool&week=1');
  await expect(c.page.getByTestId('leaderboard').getByRole('link', { name: new RegExp(a.name) })).toHaveCount(0);
  await expect(c.page.getByTestId('leaderboard').getByRole('link', { name: new RegExp(b.name) })).toBeVisible();

  // Once they are friends (mutual follow), c sees the record.
  await c.page.goto(`/u/${a.name}`);
  await c.page.getByRole('main').getByRole('button', { name: 'Follow' }).click();
  await c.page.waitForLoadState('networkidle');
  await a.page.goto(`/u/${c.name}`);
  await a.page.getByRole('main').getByRole('button', { name: 'Add friend back' }).click();
  await a.page.waitForLoadState('networkidle');
  await c.page.goto(`/u/${a.name}`);
  await expect(c.page.getByTestId('private-profile')).toHaveCount(0);
  await expect(c.page.getByRole('heading', { name: 'Match history' })).toBeVisible();
});
