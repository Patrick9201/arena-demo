import { test, expect } from '@playwright/test';
import { adminPage, balance, newPlayer } from '../helpers';

test('admin makes a promo code; players redeem once each, up to the limit', async ({ browser }) => {
  const code = `T${Date.now().toString(36).toUpperCase()}`;
  const admin = await adminPage(browser);
  await admin.goto('/admin/promos');
  await admin.fill('#pcode', code);
  await admin.fill('#credits', '250');
  await admin.fill('#max_uses', '2');
  await admin.getByRole('button', { name: 'Create code' }).click();
  await expect(admin.getByRole('cell', { name: code })).toBeVisible();

  const a = await newPlayer(browser, 'pma');
  await a.page.goto(`/wallet?promo=${code.toLowerCase()}`);
  await a.page.getByRole('button', { name: 'Redeem' }).click();
  await expect(a.page.getByText('+250 credits added.')).toBeVisible();
  expect(await balance(a.page)).toBe(1250);
  await expect(a.page.getByText('Promo code', { exact: true }).last()).toBeVisible();

  // Same player again: refused, no extra credits.
  await a.page.goto(`/wallet?promo=${code}`);
  await a.page.getByRole('button', { name: 'Redeem' }).click();
  await expect(a.page.getByText('You already used that promo code.')).toBeVisible();
  expect(await balance(a.page)).toBe(1250);

  const b = await newPlayer(browser, 'pmb');
  await b.page.goto(`/wallet?promo=${code}`);
  await b.page.getByRole('button', { name: 'Redeem' }).click();
  await expect(b.page.getByText('+250 credits added.')).toBeVisible();
  expect(await balance(b.page)).toBe(1250);

  const c = await newPlayer(browser, 'pmc');
  await c.page.goto(`/wallet?promo=${code}`);
  await c.page.getByRole('button', { name: 'Redeem' }).click();
  await expect(c.page.getByText('That promo code has been used up.')).toBeVisible();
  await c.page.goto('/wallet?promo=NOPE123');
  await c.page.getByRole('button', { name: 'Redeem' }).click();
  await expect(c.page.getByText('That promo code is not valid.')).toBeVisible();
  expect(await balance(c.page)).toBe(1000);

  await admin.goto('/admin/promos');
  await expect(admin.getByRole('row', { name: new RegExp(code) })).toContainText('2 / 2');
});

test('only admins can open the promo page', async ({ browser }) => {
  const p = await newPlayer(browser, 'pmx');
  await p.page.goto('/admin/promos');
  // The page streams, so the status code is 200; what matters is that no promo tools render.
  await expect(p.page.getByText('Page not found')).toBeVisible();
  await expect(p.page.getByRole('button', { name: 'Create code' })).toHaveCount(0);
});
