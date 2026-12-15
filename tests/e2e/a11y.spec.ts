import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { accept, createChallenge, newPlayer, report } from '../helpers';

// Accessibility: fails on any serious or critical WCAG 2.1 AA problem
// (contrast, missing labels or alt text, keyboard traps, bad ARIA).
async function scan(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const bad = r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${path}: ${v.id} (${v.impact}) ${v.help} -> ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(bad, bad.join('\n')).toEqual([]);
}

test('public pages are accessible @mobile', async ({ page }) => {
  for (const p of ['/waitlist', '/login', '/signup', '/leaderboard', '/leaderboard?by=credits&week=1', '/terms', '/dispute-rules', '/fair-play', '/privacy', '/help']) await scan(page, p);
});

test('player pages are accessible @mobile', async ({ browser }) => {
  const { page, name } = await newPlayer(browser, 'ax');
  for (const p of ['/', '/challenges', '/challenges/new', `/u/${name}`, `/q/${name}`, '/wallet', '/invite', '/settings', '/players', '/messages', '/friends'])
    await scan(page, p);
});

test('keyboard alone can sign up and open a challenge form', async ({ page }) => {
  await page.goto('/signup');
  await page.waitForLoadState('networkidle');
  await page.locator('#username').click();
  await page.keyboard.type(`kb${Date.now().toString(36)}`.slice(0, 20));
  await page.keyboard.press('Tab');
  await page.keyboard.type('password123');
  // Tab to the age box and tick it, then to the button and press it.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const el = await page.evaluate(() => {
      const a = document.activeElement as HTMLInputElement | null;
      return a ? `${a.tagName}:${a.type || ''}:${a.name || ''}:${a.textContent?.trim() || ''}` : '';
    });
    if (el.startsWith('INPUT:checkbox')) await page.keyboard.press('Space');
    if (el.startsWith('BUTTON') && /sign up/i.test(el)) { await page.keyboard.press('Enter'); break; }
  }
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/challenges/new');
  await page.waitForLoadState('networkidle');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  expect(focused).not.toBe('BODY');
});

test('match pages with rivalry, badges and next steps are accessible @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'axa');
  const b = await newPlayer(browser, 'axb');
  const url = await createChallenge(a.page, { to: b.name, stake: 20 });
  await scan(b.page, url);
  await accept(b.page, url);
  await scan(b.page, url);
  await scan(b.page, '/'); // home with the Needs you list
  await report(b.page, url, 'lost');
  await scan(a.page, url);
  await scan(a.page, `/u/${a.name}`);
  await scan(a.page, `/r/${a.name}/${b.name}`);
});

test('first Tab offers "Skip to content", and inline links are underlined (#16) @mobile', async ({ page }) => {
  await page.goto('/signup');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  const login = page.getByRole('main').getByRole('link', { name: 'Log in' });
  await expect(login).toHaveCSS('text-decoration-line', 'underline');
});

test('a conversation page is accessible @mobile', async ({ browser }) => {
  test.setTimeout(90_000);
  const a = await newPlayer(browser, 'axm');
  const b = await newPlayer(browser, 'axn');
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, url);
  await report(b.page, url, 'lost'); // past opponents can message once a match is finished
  await b.page.goto(`/messages/${a.name}`);
  await b.page.fill('#body', 'gg');
  await b.page.click('button:has-text("Send")');
  await scan(b.page, `/messages/${a.name}`);
  await scan(a.page, '/messages');
});
