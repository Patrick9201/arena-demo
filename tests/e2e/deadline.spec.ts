import { test, expect } from '@playwright/test';
import postgres from 'postgres';
import { accept, balance, createChallenge, newPlayer, PASSWORD, report } from '../helpers';

// Credits never stay locked: a silent opponent loses the match after the deadline, and a match
// nobody reports on is refunded.

async function db(fn: (sql: postgres.Sql) => Promise<unknown>) {
  const sql = postgres(process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena', { max: 1 });
  try { await fn(sql); } finally { await sql.end(); }
}
const idOf = (url: string) => url.split('/c/')[1].split(/[?#]/)[0];

test('one side reports, the other stays silent: after 24h the reported result stands', async ({ browser }) => {
  const a = await newPlayer(browser, 'ta');
  const b = await newPlayer(browser, 'tb');
  const url = await createChallenge(a.page, { to: b.name, stake: 100 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await expect(a.page.getByText(/your result stands/)).toBeVisible();

  await db((sql) => sql`update challenges set first_report_at = now() - interval '25 hours' where id = ${idOf(url)}`);
  await b.page.goto(url);
  expect(await balance(a.page)).toBe(1080);
  expect(await balance(b.page)).toBe(900);
  await db(async (sql) => {
    const [c] = await sql`select status, no_show_team from challenges where id = ${idOf(url)}`;
    expect(c).toEqual({ status: 'settled', no_show_team: 'B' });
  });
});

test('nobody reports for 7 days: everyone is refunded', async ({ browser }) => {
  const a = await newPlayer(browser, 'ua');
  const b = await newPlayer(browser, 'ub');
  const url = await createChallenge(a.page, { to: b.name, stake: 60 });
  await accept(b.page, url);
  await db((sql) => sql`update challenges set accepted_at = now() - interval '8 days' where id = ${idOf(url)}`);
  await a.page.goto('/');
  expect(await balance(a.page)).toBe(1000);
  expect(await balance(b.page)).toBe(1000);
  await db(async (sql) => {
    const [c] = await sql`select status from challenges where id = ${idOf(url)}`;
    expect(c.status).toBe('cancelled');
  });
});

test('a friend opens the challenge link, signs up and lands back on the match to accept', async ({ browser }) => {
  const a = await newPlayer(browser, 'va');
  const url = await createChallenge(a.page, { stake: 30 });
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(url);
  await friend.getByRole('link', { name: 'Sign up to accept' }).click();
  await friend.fill('#username', `vf_${Date.now().toString(36)}`);
  await friend.fill('#password', PASSWORD);
  await friend.check('input[name=age]');
  await friend.click('button:has-text("Sign up")');
  await expect(friend).toHaveURL(new RegExp(`/c/${idOf(url)}$`));
  await friend.getByRole('button', { name: /^Accept/ }).click();
  await expect(friend.getByText('Match done? Report the result.')).toBeVisible();
});
