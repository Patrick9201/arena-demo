import { test, expect } from '@playwright/test';
import postgres from 'postgres';
import { accept, adminPage, balance, createChallenge, joinTeam, newPlayer, report } from '../helpers';

// #50: a match nobody finishes reporting must not lock credits forever.

/** Pretend the match started 25 hours ago. */
async function age(url: string) {
  const id = url.split('/c/')[1].split(/[?#]/)[0];
  const db = postgres(process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena', { max: 1 });
  await db`update challenges set accepted_at = now() - interval '25 hours' where id = ${id}`;
  await db.end();
}

test('team match with a missing vote: a player sends it to an admin, who voids and refunds everyone', async ({ browser }) => {
  const a1 = await newPlayer(browser, 'sa');
  const a2 = await newPlayer(browser, 'sb');
  const b1 = await newPlayer(browser, 'sc');
  const b2 = await newPlayer(browser, 'sd');
  const url = await createChallenge(a1.page, { teamSize: 2, stake: 40 });
  await joinTeam(b1.page, url, 'B');
  await joinTeam(a2.page, url, 'A');
  await joinTeam(b2.page, url, 'B');
  await report(a1.page, url, 'won'); // nobody else ever votes

  await a1.page.goto(url);
  await expect(a1.page.getByTestId('stuck-match')).toHaveCount(0); // too early
  await age(url);
  await a1.page.goto(url);
  await a1.page.getByRole('button', { name: 'Send to an admin' }).click();
  await expect(a1.page.getByText('The players reported different winners.')).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a1.name} vs ${b1.name}` });
  await card.getByRole('button', { name: 'Void and refund' }).click();
  await expect(admin.locator('.card', { hasText: `${a1.name} vs ${b1.name}` })).toHaveCount(0);
  for (const p of [a1, a2, b1, b2]) expect(await balance(p.page)).toBe(1000);
});

test('1v1 with no reports shows up for the admin after a day, who can pick the winner', async ({ browser }) => {
  const a = await newPlayer(browser, 'se');
  const b = await newPlayer(browser, 'sf');
  const url = await createChallenge(a.page, { to: b.name, stake: 50 });
  await accept(b.page, url);
  const admin = await adminPage(browser);
  await admin.goto('/admin');
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);

  await age(url);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a.name} vs ${b.name}` });
  await expect(card).toContainText('No result yet');
  await card.getByRole('button', { name: `${b.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(b.page)).toBe(1000 - 50 + 90);
  expect(await balance(a.page)).toBe(950);
});
