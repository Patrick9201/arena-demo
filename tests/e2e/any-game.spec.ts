import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('a cornhole match runs end to end like any other @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'cha');
  const b = await newPlayer(browser, 'chb');
  await a.page.goto('/challenges/new');
  // The picker groups games by type.
  await expect(a.page.locator('#game optgroup[label="Backyard"] option', { hasText: 'Cornhole' })).toHaveCount(1);
  await expect(a.page.locator('#game optgroup[label="Bar games"] option', { hasText: 'Darts' })).toHaveCount(1);
  const url = await createChallenge(a.page, { to: b.name, game: 'Cornhole', mode: 'First to 21', stake: 20 });
  await expect(a.page.getByText('Cornhole').first()).toBeVisible();
  await accept(b.page, url);
  // In-person games get in-person instructions, never "add them on Xbox" (#74).
  await expect(b.page.getByTestId('match-steps')).toContainText(`Meet up with ${a.name}`);
  await expect(b.page.getByTestId('match-steps')).not.toContainText('Xbox');
  // Long names wrap inside the card instead of running off a phone screen (#74).
  const card = await b.page.locator('main .card').first().boundingBox();
  for (const n of [a.name, b.name]) {
    const box = await b.page.locator('main .card').first().getByRole('link', { name: n, exact: true }).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(card!.x + card!.width);
  }
  await report(b.page, url, 'lost');
  await a.page.goto(url);
  await expect(a.page.getByText(/Settled/).first()).toBeVisible();
});

test('a game that is not on the list is refused', async ({ browser }) => {
  const a = await newPlayer(browser, 'chx');
  await a.page.goto('/challenges/new');
  await a.page.waitForLoadState('networkidle');
  await a.page.locator('#game').evaluate((el: HTMLSelectElement) => {
    const o = document.createElement('option');
    o.value = o.text = 'Texas holdem';
    el.appendChild(o);
  });
  await a.page.selectOption('#game', 'Texas holdem');
  await a.page.fill('#stake', '10');
  await a.page.getByRole('button', { name: 'Lock in entry and create' }).click();
  await expect(a.page.getByText('Pick a game from the list.')).toBeVisible();
});

test('in person: the creator shows a QR code that opens the match for the other player @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'qra');
  const url = await createChallenge(a.page, { game: 'Darts', stake: 10 });
  await a.page.getByText('Show QR code').click();
  const qr = a.page.getByTestId('qr-join').getByRole('img', { name: 'QR code to join this Darts match' });
  await expect(qr).toBeVisible();
  await expect(qr.locator('svg')).toHaveCount(1);
  // A visitor who opens the link (what the QR holds) lands on the match with a way in.
  const v = await (await browser.newContext()).newPage();
  await v.goto(url);
  await expect(v.getByRole('link', { name: 'Sign up to accept' })).toBeVisible();
  // Only the creator gets the QR code.
  await expect(v.getByTestId('qr-join')).toHaveCount(0);
});
