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
