import { test, expect } from '@playwright/test';
import { accept, createChallenge, newPlayer, report } from '../helpers';

test('each rivalry has its own shareable page with every meeting @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'rpa');
  const b = await newPlayer(browser, 'rpb');
  for (const [loser, winner] of [[b, a], [b, a], [a, b]] as const) {
    const url = await createChallenge(winner.page, { to: loser.name, game: 'Halo Infinite', stake: 10 });
    await accept(loser.page, url);
    await report(loser.page, url, 'lost');
  }
  // From a finished match's Rivalry card.
  const lastMatch = b.page.url();
  await a.page.goto(lastMatch);
  await a.page.getByRole('link', { name: 'Full rivalry' }).click();
  await expect(a.page).toHaveURL(/\/r\//);
  await expect(a.page.getByTestId('rivalry-summary')).toContainText(`${a.name} leads 2-1 after 3 matches · mostly Halo Infinite`);
  await expect(a.page.getByTestId('meetings').locator('li')).toHaveCount(3);
  await expect(a.page).toHaveTitle(new RegExp(`${a.name} 2-1 ${b.name}|${b.name} 1-2 ${a.name}`));
  await a.page.getByRole('link', { name: `Run it back vs ${b.name}` }).click();
  await expect(a.page.locator('#to')).toHaveValue(b.name);

  // From the profile's Top rivals.
  await b.page.goto(`/u/${b.name}`);
  await b.page.getByTestId('top-rivals').getByRole('link', { name: /1-2 in 3 meetings/ }).click();
  await expect(b.page.getByTestId('rivalry-summary')).toContainText(`${a.name} leads 2-1`);

  // A visitor sees it too, with a sign-up button.
  const v = await (await browser.newContext()).newPage();
  await v.goto(`/r/${a.name}/${b.name}`);
  await expect(v.getByRole('link', { name: 'Start your own rivalry' })).toBeVisible();
  // Share card: a real PNG in the page's og:image, and a one-tap post to X with utm tags.
  const og = await v.locator('meta[property="og:image"]').first().getAttribute('content');
  expect(og).toContain('opengraph-image');
  const img = await v.request.get(new URL(og!).pathname + new URL(og!).search);
  expect(img.status()).toBe(200);
  expect(img.headers()['content-type']).toContain('image/png');
  expect((await img.body()).length).toBeGreaterThan(5000);
  const xHref = await v.getByRole('link', { name: 'Post on X' }).getAttribute('href');
  expect(xHref).toContain('https://x.com/intent/post');
  expect(decodeURIComponent(xHref!)).toContain('utm_campaign=rivalry');
  // Amounts are hidden from visitors unless both players share them; the players still see them.
  await expect(v.getByTestId('meetings').locator('li').first()).toBeVisible();
  await expect(v.getByTestId('meetings')).not.toContainText(' cr');
  await a.page.goto(`/r/${a.name}/${b.name}`);
  await expect(a.page.getByTestId('meetings').locator('li').first()).toContainText('10 cr');
});

test('rivalry page handles no matches, same player twice and unknown players', async ({ browser }) => {
  const a = await newPlayer(browser, 'rqa');
  const b = await newPlayer(browser, 'rqb');
  await a.page.goto(`/r/${a.name}/${b.name}`);
  await expect(a.page.getByTestId('rivalry-summary')).toContainText('No matches yet');
  await a.page.goto(`/r/${a.name}/${a.name}`);
  await expect(a.page.getByText('Page not found')).toBeVisible();
  await a.page.goto(`/r/${a.name}/nobody-zz-404`);
  await expect(a.page.getByText('Page not found')).toBeVisible();
});
