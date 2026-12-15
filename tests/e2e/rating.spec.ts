import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('per-game skill ratings move with results and show before you accept @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'rta');
  const b = await newPlayer(browser, 'rtb');
  // a beats b three times at chess.
  for (let i = 0; i < 3; i++) {
    const url = await createChallenge(a.page, { to: b.name, game: 'Chess', stake: 5 });
    await accept(b.page, url);
    await report(b.page, url, 'lost');
  }
  await a.page.goto(`/u/${a.name}`);
  const mine = a.page.getByTestId('skill-ratings');
  await expect(mine).toContainText('Chess');
  await expect(mine).toContainText('3 matches');
  const aRating = Number((await mine.locator('b').first().textContent())?.trim());
  expect(aRating).toBeGreaterThan(1000);
  await b.page.goto(`/u/${b.name}`);
  const bRating = Number((await b.page.getByTestId('skill-ratings').locator('b').first().textContent())?.trim());
  expect(bRating).toBeLessThan(1000);
  expect(aRating + bRating).toBe(2000);

  // An open challenge shows each side's rating in that game; a newcomer shows as New.
  const c = await newPlayer(browser, 'rtc');
  const url = await createChallenge(a.page, { to: c.name, game: 'Chess', stake: 5 });
  await c.page.goto(url);
  const card = c.page.getByTestId('know-your-opponent');
  await expect(card.getByTestId('skill-rating').first()).toContainText(`Chess rating ${aRating}`);
  await expect(card).toContainText('Chess rating New');
});
