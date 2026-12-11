import { test, expect } from '@playwright/test';
import { newPlayer, createChallenge, joinTeam, report, balance, adminPage } from '../helpers';

// Team matches: every player locks the same stake; the winning team splits the pot minus the fee.

test('2v2: teams fill, every player votes, both winners split the pot @mobile', async ({ browser }) => {
  const a1 = await newPlayer(browser, 'ta');
  const a2 = await newPlayer(browser, 'tb');
  const b1 = await newPlayer(browser, 'tc');
  const b2 = await newPlayer(browser, 'td');
  const url = await createChallenge(a1.page, { teamSize: 2, stake: 100, mode: 'Search and Destroy' });
  await expect(a1.page.getByText("2v2 · each player's entry: 100 credits")).toBeVisible();
  await expect(a1.page.getByTestId('team-A')).toContainText(a1.name);
  await expect(a1.page.getByTestId('team-B')).toContainText('Open spot');

  await joinTeam(b1.page, url, 'B'); // first on team B becomes its captain
  await joinTeam(a2.page, url, 'A');
  await joinTeam(b2.page, url, 'B');
  for (const p of [a1, a2, b1, b2]) expect(await balance(p.page)).toBe(900);

  // Teammates vote too, not just captains.
  await report(a2.page, url, 'won');
  await expect(a2.page.getByText('You voted that your team won.')).toBeVisible();
  await expect(a2.page.getByTestId('votes-A')).toContainText('1 of 2 voted');
  await report(a1.page, url, 'won');
  // One loser saying "we lost" isn't a majority of a 2-player team, so nothing settles yet.
  await report(b1.page, url, 'lost');
  await expect(b1.page.getByTestId('team-vote')).toBeVisible();
  expect(await balance(a1.page)).toBe(900);
  await report(b2.page, url, 'lost');
  await a2.page.goto(url);
  await expect(a2.page.getByText('Team A wins · 180 cr each')).toBeVisible();
  // Pot 400, fee 40, 360 split two ways.
  expect(await balance(a1.page)).toBe(1080);
  expect(await balance(a2.page)).toBe(1080);
  expect(await balance(b1.page)).toBe(900);
  expect(await balance(b2.page)).toBe(900);

  // Every player's record counts the match.
  await a2.page.goto(`/u/${a2.name}`);
  await expect(a2.page.getByText('Wins', { exact: true }).locator('..')).toContainText('1');
});

test('one player (or an alt) cannot throw a team match by voting "we lost" alone', async ({ browser }) => {
  const a1 = await newPlayer(browser, 'tq');
  const a2 = await newPlayer(browser, 'tr');
  const b1 = await newPlayer(browser, 'ts');
  const b2 = await newPlayer(browser, 'tt');
  const url = await createChallenge(a1.page, { teamSize: 2, stake: 50 });
  await joinTeam(b1.page, url, 'B');
  await joinTeam(a2.page, url, 'A');
  await joinTeam(b2.page, url, 'B');
  // Team B's captain tries to hand the match to team A.
  await report(b1.page, url, 'lost');
  await report(a1.page, url, 'won');
  await report(a2.page, url, 'won');
  await b2.page.goto(url);
  await expect(b2.page.getByTestId('team-vote')).toBeVisible();
  await expect(b2.page.getByText(/Team A wins/)).toHaveCount(0);
  expect(await balance(a1.page)).toBe(950);
  // Their teammate says they won, so team B has no majority and the match waits. A change of vote counts.
  await report(b2.page, url, 'won');
  await report(b1.page, url, 'won');
  await b1.page.goto(url);
  await expect(b1.page.getByText('The players reported different winners.')).toBeVisible();
});

test('team match guards: full team, double join, leave refunds, cancel refunds everyone', async ({ browser }) => {
  const a1 = await newPlayer(browser, 'tg');
  const a2 = await newPlayer(browser, 'th');
  const x = await newPlayer(browser, 'ti');
  const b1 = await newPlayer(browser, 'tj');
  const url = await createChallenge(a1.page, { teamSize: 2, stake: 50 });
  await joinTeam(a2.page, url, 'A');
  // Team A is full: no join button for it.
  await x.page.goto(url);
  await expect(x.page.getByRole('button', { name: /Join Team A/ })).toHaveCount(0);
  await joinTeam(b1.page, url, 'B');
  // Already in: no join buttons.
  await b1.page.goto(url);
  await expect(b1.page.getByRole('button', { name: /Join Team/ })).toHaveCount(0);

  // Team B's captain leaves: refunded, and the spot opens.
  await b1.page.click('button:has-text("Leave team")');
  await b1.page.waitForLoadState('networkidle');
  expect(await balance(b1.page)).toBe(1000);

  // Creator cancels: everyone still in gets their stake back.
  await a1.page.goto(url);
  await a1.page.click('button:has-text("Cancel and refund")');
  await a1.page.waitForLoadState('networkidle');
  expect(await balance(a1.page)).toBe(1000);
  expect(await balance(a2.page)).toBe(1000);
});

test('team dispute: admin picks the winning team, all its players are paid', async ({ browser }) => {
  const a1 = await newPlayer(browser, 'tk');
  const a2 = await newPlayer(browser, 'tl');
  const b1 = await newPlayer(browser, 'tm');
  const b2 = await newPlayer(browser, 'tn');
  const url = await createChallenge(a1.page, { teamSize: 2, stake: 25 });
  await joinTeam(b1.page, url, 'B');
  await joinTeam(a2.page, url, 'A');
  await joinTeam(b2.page, url, 'B');
  for (const p of [a1, a2, b1, b2]) await report(p.page, url, 'won');
  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a1.name} vs ${b1.name}` });
  await card.getByRole('button', { name: `Team B (${b1.name}) won` }).click();
  await expect(admin.locator('.card', { hasText: `${a1.name} vs ${b1.name}` })).toHaveCount(0);
  // Pot 100, fee 10, 45 each.
  expect(await balance(b1.page)).toBe(1020);
  expect(await balance(b2.page)).toBe(1020);
  expect(await balance(a2.page)).toBe(975);
});
