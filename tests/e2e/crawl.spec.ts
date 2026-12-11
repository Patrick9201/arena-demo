import { test, expect, type Page, type Browser } from '@playwright/test';
import { accept, adminPage, createChallenge, newPlayer, report } from '../helpers';
import { BANNED_COPY } from '../copy-rules';

/**
 * Monkey test: visit every page as a real player would, click every button and
 * link one at a time, and fail on any crash: a 5xx response, an uncaught
 * browser error, a console error, or a Next.js error screen.
 */

const CRASH_TEXT = /Application error|server-side exception|client-side exception|Internal Server Error|This page couldn.t load|Something went wrong|Something broke on this page/i;
// Clicks that would end the crawl for this account rather than test a page.
const SKIP = /^(Log out)$/i;

function watch(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource: the server responded with a status of 404/.test(m.text())) {
      problems.push(`console error: ${m.text()}`);
    }
  });
  page.on('response', (r) => {
    if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`);
  });
  return problems;
}

async function assertHealthy(page: Page, problems: string[], where: string) {
  await page.waitForLoadState('networkidle').catch(() => {});
  const body = (await page.locator('body').innerText().catch(() => '')) || '';
  expect(body, `${where}: crash screen`).not.toMatch(CRASH_TEXT);
  expect(body.match(BANNED_COPY)?.[0] ?? null, `${where}: banned word on the page (see tests/copy-rules.ts)`).toBeNull();
  expect(problems, `${where}: errors`).toEqual([]);
}

/** Click every visible button and link on a page, reloading between clicks. */
async function clickEverything(page: Page, path: string) {
  const problems = watch(page);
  await page.goto(path);
  await assertHealthy(page, problems, path);
  const count = await page.locator('main button:visible, main a:visible, header a:visible').count();
  for (let i = 0; i < count; i++) {
    await page.goto(path);
    const el = page.locator('main button:visible, main a:visible, header a:visible').nth(i);
    if (!(await el.count())) continue;
    const label = ((await el.innerText().catch(() => '')) || (await el.getAttribute('href')) || '').trim();
    if (SKIP.test(label) || (await el.getAttribute('target')) === '_blank') continue;
    await el.click({ timeout: 5000 }).catch(() => {});
    await assertHealthy(page, problems, `${path} → "${label}"`);
  }
}

async function scenario(browser: Browser) {
  const a = await newPlayer(browser, 'cwa');
  const b = await newPlayer(browser, 'cwb');
  const open = await createChallenge(a.page, { stake: 10, rules: 'Best of 3' });
  const live = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, live);
  const disputed = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, disputed);
  await report(a.page, disputed, 'won');
  await report(b.page, disputed, 'won');
  const settled = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, settled);
  await report(b.page, settled, 'lost');
  const path = (u: string) => new URL(u).pathname;
  return { a, b, open: path(open), live: path(live), disputed: path(disputed), settled: path(settled) };
}

test('no page or button crashes, for a signed-in player @mobile', async ({ browser }) => {
  test.setTimeout(420_000);
  const s = await scenario(browser);
  const pages = [
    '/', '/challenges', '/challenges/new', `/challenges/new?to=${s.b.name}`, '/leaderboard', '/players',
    `/players?q=${s.b.name}`, '/wallet', '/invite', '/settings', '/messages', '/friends', `/messages/${s.a.name}`,
    `/u/${s.a.name}`, `/u/${s.b.name}`, `/u/${s.b.name}/followers`, `/u/${s.b.name}/following`, `/q/${s.a.name}`, `/q/${s.b.name}`, `/r/${s.a.name}/${s.b.name}`,
    s.live, s.disputed, s.settled,
  ];
  for (const p of pages) await clickEverything(s.b.page, p);
  // The open challenge last: clicking Accept changes it.
  await clickEverything(s.b.page, s.open);
});

test('no page crashes for a visitor without an account @mobile', async ({ browser }) => {
  test.setTimeout(120_000);
  const s = await scenario(browser);
  const visitor = await (await browser.newContext()).newPage();
  for (const p of ['/', '/login', '/signup', `/signup?ref=${s.a.name}`, '/leaderboard', `/u/${s.a.name}`, `/q/${s.a.name}`, `/r/${s.a.name}/${s.b.name}`, s.open, s.settled, '/no-such-page', '/c/not-a-real-id', '/u/nobody-here-123']) {
    await clickEverything(visitor, p);
  }
});

test('no admin page or button crashes @serial', async ({ browser }) => {
  test.setTimeout(120_000);
  await scenario(browser);
  const admin = await adminPage(browser);
  await clickEverything(admin, '/admin');
  await clickEverything(admin, '/admin/reports');
});

test('bad input never crashes a form', async ({ browser }) => {
  const a = await newPlayer(browser, 'cwi');
  const problems = watch(a.page);
  await a.page.goto('/challenges/new');
  await a.page.selectOption('#game', 'Fortnite');
  await a.page.fill('#stake', '999999');
  await a.page.locator('#stake').evaluate((el: HTMLInputElement) => el.removeAttribute('max'));
  await a.page.click('button:has-text("Lock in entry")');
  await assertHealthy(a.page, problems, 'entry too high');
  await a.page.goto('/challenges/new?to=nobody-here-xyz');
  await a.page.selectOption('#game', 'Fortnite');
  await a.page.click('button:has-text("Lock in entry")');
  await assertHealthy(a.page, problems, 'unknown opponent');
  await a.page.goto('/players?q=%27%22%3B--');
  await assertHealthy(a.page, problems, 'weird search');
});
