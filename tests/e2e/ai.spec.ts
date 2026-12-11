import { test, expect, type Page } from '@playwright/test';
import { accept, adminPage, balance, createChallenge, newPlayer, pngWith, report, upload } from '../helpers';

// These run against the fake Claude API in tests/mocks/claude.mjs.

async function disputeCard(admin: Page, a: string, b: string) {
  await admin.goto('/admin');
  return admin.locator('.card', { hasText: `${a} vs ${b}` });
}

test('AI reads the proof when a match is disputed and suggests a winner; admin still decides', async ({ browser }) => {
  const a = await newPlayer(browser, 'aia');
  const b = await newPlayer(browser, 'aib');
  const url = await createChallenge(a.page, { to: b.name, stake: 100 });
  await accept(b.page, url);
  await upload(b.page, url, { name: 'score.png', mimeType: 'image/png', buffer: pngWith('WINNER:B') });
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');

  const admin = await adminPage(browser);
  // The AI check runs in the background right after the dispute starts.
  await expect(async () => {
    const card = await disputeCard(admin, a.name, b.name);
    await expect(card.getByTestId('ai-verdict')).toContainText(`AI suggests: ${b.name} won`, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const card = await disputeCard(admin, a.name, b.name);
  await expect(card.getByTestId('ai-verdict')).toContainText('high confidence, score 50-42');

  // A suggestion never moves credits.
  expect(await balance(a.page)).toBe(900);
  expect(await balance(b.page)).toBe(900);

  await card.getByRole('button', { name: `${b.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(b.page)).toBe(1080);
  expect(await balance(a.page)).toBe(900);
});

test('new proof in a dispute is read too, and admin can re-check', async ({ browser }) => {
  const a = await newPlayer(browser, 'aic');
  const b = await newPlayer(browser, 'aid');
  const url = await createChallenge(a.page, { to: b.name, stake: 40 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');

  const admin = await adminPage(browser);
  let card = await disputeCard(admin, a.name, b.name);
  await expect(card.getByText('AI will read the screenshots once a player uploads one.')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Ask AI' })).toHaveCount(0);

  // A blurry shot: AI can't tell.
  await upload(a.page, url, { name: 'blurry.png', mimeType: 'image/png', buffer: pngWith('nothing') });
  await expect(async () => {
    card = await disputeCard(admin, a.name, b.name);
    await expect(card.getByTestId('ai-verdict')).toContainText('AI could not tell who won', { timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  // A clear one arrives; the background check updates the suggestion.
  await upload(a.page, url, { name: 'clear.png', mimeType: 'image/png', buffer: pngWith('WINNER:A') });
  await expect(async () => {
    card = await disputeCard(admin, a.name, b.name);
    await expect(card.getByTestId('ai-verdict')).toContainText(`AI suggests: ${a.name} won`, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await card.getByRole('button', { name: 'Re-check with AI' }).click();
  card = admin.locator('.card', { hasText: `${a.name} vs ${b.name}` });
  await expect(card.getByTestId('ai-verdict')).toContainText('Read 2 screenshots.');
  expect(await balance(a.page)).toBe(960);
  expect(await balance(b.page)).toBe(960);
});

test('if the AI service fails, the dispute still works and the admin sees a clear error', async ({ browser }) => {
  const a = await newPlayer(browser, 'aie');
  const b = await newPlayer(browser, 'aif');
  const url = await createChallenge(a.page, { to: b.name, stake: 30 });
  await accept(b.page, url);
  await upload(a.page, url, { name: 'x.png', mimeType: 'image/png', buffer: pngWith('FAIL') });
  await report(a.page, url, 'won');
  await report(b.page, url, 'won');
  await expect(b.page.getByText('reported different winners')).toBeVisible();

  const admin = await adminPage(browser);
  const card = await disputeCard(admin, a.name, b.name);
  await card.getByRole('button', { name: 'Ask AI' }).click();
  await expect(admin.getByText('The AI check failed. Try again in a minute.')).toBeVisible();
  await admin.locator('.card', { hasText: `${a.name} vs ${b.name}` }).getByRole('button', { name: 'Void and refund' }).click();
  await expect(admin.locator('.card', { hasText: `${a.name} vs ${b.name}` })).toHaveCount(0);
  expect(await balance(a.page)).toBe(1000);
  expect(await balance(b.page)).toBe(1000);
});
