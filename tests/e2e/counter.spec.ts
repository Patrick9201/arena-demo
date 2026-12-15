import { test, expect } from '@playwright/test';
import { createChallenge, newPlayer, report } from '../helpers';

const balance = async (page: import('@playwright/test').Page) =>
  Number((await page.getByRole('banner').getByText(/ cr$/).first().textContent())!.replace(/[^\d]/g, ''));

test('the invited player counters with new terms; the creator is refunded and accepts the counter @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'coa');
  const b = await newPlayer(browser, 'cob');
  const url = await createChallenge(a.page, { to: b.name, game: 'Pool', mode: '8-ball', stake: 100 });
  await b.page.goto(url);
  await b.page.getByTestId('counter-offer').getByText('Counter-offer', { exact: true }).click();
  await b.page.fill('#counter_stake', '40');
  await b.page.fill('#counter_mode', '9-ball, race to 3');
  await b.page.getByRole('button', { name: 'Send counter-offer' }).click();
  await b.page.waitForURL((u) => u.href !== url);
  const counter = b.page.url();
  await expect(b.page.getByTestId('is-counter')).toContainText(`Counter-offer from ${b.name}`);

  // The original is cancelled and points to the counter; a got the 100 back.
  await a.page.goto(url);
  await expect(a.page.getByTestId('countered')).toContainText(`${b.name} sent a counter-offer`);
  expect(await balance(a.page)).toBe(1000);
  await a.page.getByRole('link', { name: 'See the counter-offer' }).click();
  await expect(a.page).toHaveURL(counter);
  await expect(a.page.getByText('9-ball, race to 3')).toBeVisible();
  await a.page.getByRole('button', { name: /Accept · 40 credit entry/ }).click();
  await a.page.waitForLoadState('networkidle');
  await report(a.page, counter, 'lost');
  await b.page.goto(counter);
  await expect(b.page.getByText(/Settled/).first()).toBeVisible();
});

test('only the invited player can counter, and not for more credits than they have', async ({ browser }) => {
  const a = await newPlayer(browser, 'cxa');
  const b = await newPlayer(browser, 'cxb');
  const c = await newPlayer(browser, 'cxc');
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await c.page.goto(url);
  await expect(c.page.getByTestId('counter-offer')).toHaveCount(0);
  await a.page.goto(url);
  await expect(a.page.getByTestId('counter-offer')).toHaveCount(0);
  await b.page.goto(url);
  await b.page.getByTestId('counter-offer').getByText('Counter-offer', { exact: true }).click();
  await b.page.locator('#counter_stake').evaluate((el: HTMLInputElement) => { el.removeAttribute('max'); });
  await b.page.fill('#counter_stake', '5000');
  await b.page.getByRole('button', { name: 'Send counter-offer' }).click();
  await expect(b.page.getByText(/Entry must be between 1 and/)).toBeVisible();
});
