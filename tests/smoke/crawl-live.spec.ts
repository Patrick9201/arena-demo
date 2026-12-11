import { test, expect, type Page } from '@playwright/test';

// Read-only crawl of the live site: open every main page, follow every link,
// and fail on any crash screen, 5xx response or browser error. Clicks links only,
// never buttons, so it changes nothing in production.
const CRASH = /Application error|server-side exception|client-side exception|Internal Server Error|Something broke on this page/i;

test.describe.configure({ timeout: 180_000 });

async function crawl(page: Page, paths: string[]) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`); });
  const seen = new Set<string>();
  const queue = [...paths];
  while (queue.length && seen.size < 60) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    await page.goto(path);
    await page.waitForLoadState('networkidle').catch(() => {});
    expect(await page.locator('body').innerText(), `${path}: crash screen`).not.toMatch(CRASH);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
      if (!seen.has(href) && !href.startsWith('/proof/') && !href.includes('/export')) queue.push(href);
    }
  }
  expect(problems).toEqual([]);
}

test('visitor crawl of the live site', async ({ page }) => {
  await crawl(page, ['/', '/waitlist', '/login', '/signup', '/leaderboard']);
});

test('signed-in crawl of the live site', async ({ page }) => {
  test.skip(!process.env.QA_USER || !process.env.QA_PASS, 'QA_USER and QA_PASS not set');
  await page.goto('/login');
  await page.fill('#username', process.env.QA_USER!);
  await page.fill('#password', process.env.QA_PASS!);
  await page.click('button:has-text("Log in")');
  await expect(page).toHaveURL(/\/$/);
  await crawl(page, ['/', '/challenges', '/challenges/new', '/leaderboard', '/players', '/wallet', '/invite', '/settings']);
});
