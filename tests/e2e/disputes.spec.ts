import { test, expect } from '@playwright/test';
import { accept, adminPage, balance, createChallenge, newPlayer, report } from '../helpers';

test.describe.configure({ mode: 'serial' });

test('both claim the win, admin picks the winner', async ({ browser }) => {
  const a = await newPlayer(browser, 'da');
  const b = await newPlayer(browser, 'db');
  const url = await createChallenge(a.page, { to: b.name, stake: 100, game: 'EA SPORTS FC' });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');
  await expect(b.page.getByText('reported different winners')).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a.name} vs ${b.name}` });
  await card.getByRole('button', { name: `${b.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(b.page)).toBe(1080);
});

test('admin can void a dispute and refund both', async ({ browser }) => {
  const a = await newPlayer(browser, 'xa');
  const b = await newPlayer(browser, 'xb');
  const url = await createChallenge(a.page, { to: b.name, stake: 70 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');

  const admin = await adminPage(browser);
  await admin.goto('/admin');
  await admin.locator('.card', { hasText: `${a.name} vs ${b.name}` }).getByRole('button', { name: 'Void and refund' }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(a.page)).toBe(1000);
  expect(await balance(b.page)).toBe(1000);
});

test('dispute timeline: status, decision time, and the ruling reason', async ({ browser }) => {
  const a = await newPlayer(browser, 'ta');
  const b = await newPlayer(browser, 'tb');
  const url = await createChallenge(a.page, { to: b.name, stake: 40 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');

  const timeline = a.page.getByTestId('dispute-timeline');
  await a.page.goto(url);
  await expect(timeline.locator('[aria-current="step"] span').first()).toHaveText('Disputed');
  await expect(a.page.getByTestId('dispute-deadline')).toContainText(/Decision expected within (24|23)h/);

  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a.name} vs ${b.name}` });
  await card.getByRole('button', { name: 'Mark under review' }).click();
  await expect(card.getByRole('button', { name: 'Mark under review' })).toHaveCount(0);
  await a.page.goto(url);
  await expect(timeline.locator('[aria-current="step"] span').first()).toHaveText('Under review');

  await card.getByLabel('Reason players will see').fill('Scoreboard shows 3-1');
  await card.getByRole('button', { name: `${a.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  await b.page.goto(url);
  await expect(b.page.getByTestId('dispute-timeline').locator('[aria-current="step"] span').first()).toHaveText('Decided');
  await expect(b.page.getByTestId('dispute-reason')).toContainText('Scoreboard shows 3-1');
});
