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
