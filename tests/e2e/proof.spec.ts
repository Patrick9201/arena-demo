import { test, expect, type Page } from '@playwright/test';
import { accept, adminPage, balance, createChallenge, newPlayer, report } from '../helpers';

// A real 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function upload(page: Page, url: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto(url);
  await page.setInputFiles('#proof', file);
  await page.getByRole('button', { name: 'Upload proof' }).click();
  await page.waitForLoadState('networkidle');
}

test('players upload proof in a dispute, admin sees it and settles @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'pa');
  const b = await newPlayer(browser, 'pb');
  const url = await createChallenge(a.page, { to: b.name, stake: 100 });
  await accept(b.page, url);

  // Proof can be added before reporting too.
  await upload(a.page, url, { name: 'score.png', mimeType: 'image/png', buffer: PNG });
  await expect(a.page.getByRole('img', { name: `Proof from ${a.name}` })).toBeVisible();

  await report(a.page, url, 'won');
  await report(b.page, url, 'won');
  await upload(b.page, url, { name: 'mine.png', mimeType: 'image/png', buffer: PNG });
  await expect(b.page.getByRole('img', { name: `Proof from ${b.name}` })).toBeVisible();
  await expect(b.page.getByRole('img', { name: `Proof from ${a.name}` })).toBeVisible();

  // The image itself is served to players.
  const src = await b.page.getByRole('img', { name: `Proof from ${a.name}` }).getAttribute('src');
  const res = await b.page.request.get(src!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/png');

  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${a.name} vs ${b.name}` });
  await expect(card.getByRole('img', { name: `Proof from ${a.name}` })).toBeVisible();
  await expect(card.getByRole('img', { name: `Proof from ${b.name}` })).toBeVisible();
  await card.getByRole('button', { name: `${a.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(a.page)).toBe(1080);
  expect(await balance(b.page)).toBe(900);

  // After settling, proof stays visible but no more uploads.
  await a.page.goto(url);
  await expect(a.page.getByRole('img', { name: `Proof from ${a.name}` })).toBeVisible();
  await expect(a.page.locator('#proof')).toHaveCount(0);
});

test('proof is private to the two players and admins', async ({ browser }) => {
  const a = await newPlayer(browser, 'qa');
  const b = await newPlayer(browser, 'qb');
  const outsider = await newPlayer(browser, 'qo');
  const url = await createChallenge(a.page, { to: b.name, stake: 50 });
  await accept(b.page, url);
  await upload(a.page, url, { name: 'score.png', mimeType: 'image/png', buffer: PNG });
  const src = await a.page.getByRole('img', { name: `Proof from ${a.name}` }).getAttribute('src');

  await outsider.page.goto(url);
  await expect(outsider.page.getByText('Match in progress.')).toBeVisible();
  await expect(outsider.page.getByRole('img', { name: /Proof from/ })).toHaveCount(0);
  await expect(outsider.page.locator('#proof')).toHaveCount(0);
  expect((await outsider.page.request.get(src!)).status()).toBe(404);

  const anon = await (await browser.newContext()).newPage();
  expect((await anon.request.get(new URL(src!, url).toString())).status()).toBe(404);

  const admin = await adminPage(browser);
  expect((await admin.request.get(src!)).status()).toBe(200);
  expect(await balance(a.page)).toBe(950);
  expect(await balance(b.page)).toBe(950);
});

test('proof upload rejects files that are not images, and caps uploads per player', async ({ browser }) => {
  const a = await newPlayer(browser, 'ra');
  const b = await newPlayer(browser, 'rb');
  const url = await createChallenge(a.page, { to: b.name, stake: 20 });
  await accept(b.page, url);

  // A text file renamed to .png is caught by its contents.
  await upload(a.page, url, { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not really an image') });
  await expect(a.page.getByText('Proof must be a JPG, PNG or WebP image.')).toBeVisible();
  await expect(a.page.getByRole('img', { name: /Proof from/ })).toHaveCount(0);

  for (let i = 0; i < 3; i++) await upload(a.page, url, { name: `s${i}.png`, mimeType: 'image/png', buffer: PNG });
  await expect(a.page.getByRole('img', { name: `Proof from ${a.name}` })).toHaveCount(3);
  await expect(a.page.locator('#proof')).toHaveCount(0);
  expect(await balance(a.page)).toBe(980);
});
