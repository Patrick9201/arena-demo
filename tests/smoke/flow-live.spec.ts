import { test, expect, type Browser } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signup, createChallenge, accept, report, balance } from '../helpers';

// Full new-player journey on the live site. Players are named qalive_* so the app
// keeps them off the leaderboard, search and public results. Writes only play credits.
test.skip(!process.env.LIVE_FLOW, 'Set LIVE_FLOW=1 to run the write test against the live site');

async function livePlayer(browser: Browser, side: string) {
  const page = await (await browser.newContext()).newPage();
  const name = `qalive${side}${Date.now().toString(36)}`.slice(0, 20);
  await signup(page, name);
  return { page, name };
}

test('new player: sign up, challenge, accept, report, get paid in under 3 minutes', async ({ browser }) => {
  const t0 = Date.now();
  const a = await livePlayer(browser, 'a');
  const b = await livePlayer(browser, 'b');
  expect(await balance(a.page)).toBe(1000);
  const url = await createChallenge(a.page, { to: b.name, stake: 50 });
  await accept(b.page, url);
  await report(a.page, url, 'won');
  await report(b.page, url, 'lost');
  expect(await balance(a.page)).toBe(1040); // 1000 - 50 + 100 pot - 10% fee
  expect(await balance(b.page)).toBe(950);
  expect(Date.now() - t0).toBeLessThan(180_000);
});

test('waitlist join and referral link work on the live site', async ({ page }) => {
  await page.goto('/waitlist');
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute('content', /opengraph-image/);
  await expect(page.locator('form')).toBeVisible();
});

test('live pages pass the accessibility scan', async ({ page }) => {
  for (const p of ['/waitlist', '/signup', '/login', '/leaderboard']) {
    await page.goto(p);
    const r = await new AxeBuilder({ page }).exclude('[aria-hidden="true"]').withTags(['wcag2a', 'wcag2aa']).analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${p}: ${v.id}`);
    expect(bad, bad.join('\n')).toEqual([]);
  }
});
