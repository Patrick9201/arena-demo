import { test, expect } from '@playwright/test';
import postgres from 'postgres';
import { accept, adminPage, createChallenge, newPlayer, report } from '../helpers';

test('Fair Play reads "new" until 3 matches, then shows how many reported results held up', async ({ browser }) => {
  const a = await newPlayer(browser, 'fpa');
  const b = await newPlayer(browser, 'fpb');
  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByTestId('fair-play').first()).toHaveText('Fair Play: new');

  // Two matches a concedes honestly.
  for (let i = 0; i < 2; i++) {
    const url = await createChallenge(a.page, { to: b.name, stake: 10 });
    await accept(b.page, url);
    await report(a.page, url, 'lost');
  }
  // One where a claims a win that the admin overturns.
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');
  const admin = await adminPage(browser);
  await admin.goto('/admin');
  await admin.locator('.card', { hasText: `${a.name} vs ${b.name}` }).getByRole('button', { name: `${b.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);

  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByTestId('fair-play').first()).toHaveText('Fair Play 67%');
  await a.page.goto(`/u/${b.name}`);
  await expect(a.page.getByTestId('fair-play').first()).toHaveText('Fair Play 100%');
});

test('open challenge shows the challenger record and badges before you accept @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'koa');
  const b = await newPlayer(browser, 'kob');
  const url = await createChallenge(a.page, { stake: 15 });
  await b.page.goto(url);
  const box = b.page.getByTestId('know-your-opponent');
  await expect(box).toContainText(a.name);
  await expect(box).toContainText('0-0 record');
  await expect(box.getByTestId('fair-play')).toHaveText('Fair Play: new');
});

test('the first 1,000 accounts get a numbered Founder badge', async ({ browser }) => {
  const a = await newPlayer(browser, 'fo');
  const db = postgres(process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena', { max: 1 });
  const [{ n }] = await db`
    select count(*)::int as n from users u, users me
    where lower(me.username) = lower(${a.name}) and (u.created_at, u.id) <= (me.created_at, me.id)`;
  await db.end();
  await a.page.goto(`/u/${a.name}`);
  if (n <= 1000) await expect(a.page.getByTestId('founder')).toHaveText(`Founder #${n}`);
  else await expect(a.page.getByTestId('founder')).toHaveCount(0);
});
