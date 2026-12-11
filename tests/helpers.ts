import { expect, type Browser, type Page } from '@playwright/test';

export const PASSWORD = 'password123';
let n = 0;

/** A unique gamertag per test run (max 20 chars). */
export function tag(prefix: string) {
  n += 1;
  const rnd = Math.random().toString(36).slice(2, 7);
  return `${prefix}${rnd}${n}`.slice(0, 20);
}

export async function newPlayer(browser: Browser, prefix = 'p', opts: { ref?: string } = {}) {
  const page = await (await browser.newContext()).newPage();
  const name = tag(prefix);
  await signup(page, name, opts.ref);
  return { page, name };
}

export async function signup(page: Page, name: string, ref?: string) {
  await page.goto(`/signup${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`);
  await page.fill('#username', name);
  await page.fill('#password', PASSWORD);
  await page.check('input[name=age]');
  await page.click('button:has-text("Sign up")');
  await expect(page).toHaveURL(/\/$/);
}

export async function login(page: Page, name: string) {
  await page.goto('/login');
  await page.fill('#username', name);
  await page.fill('#password', PASSWORD);
  await page.click('button:has-text("Log in")');
  await expect(page).toHaveURL(/\/$/);
}

/** Admin account named in ADMIN_USERNAMES (qa_admin by default). Creates it on first use. */
export async function adminPage(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  const name = process.env.QA_ADMIN || 'qa_admin';
  await page.goto('/login');
  await page.fill('#username', name);
  await page.fill('#password', PASSWORD);
  await page.click('button:has-text("Log in")');
  await page.waitForLoadState('networkidle');
  if (page.url().includes('/login')) {
    // First use on a fresh database. Another worker may create it at the same moment,
    // so if the name is taken by then, just log in.
    await page.goto('/signup');
    await page.fill('#username', name);
    await page.fill('#password', PASSWORD);
    await page.check('input[name=age]');
    await page.click('button:has-text("Sign up")');
    await page.waitForLoadState('networkidle');
    if (page.url().includes('/signup')) await login(page, name);
  }
  await expect(page).toHaveURL(/\/$/);
  return page;
}

export async function balance(page: Page) {
  await page.goto('/wallet');
  const text = await page.locator('p.text-4xl').innerText();
  return Number(text.replace(/[^0-9]/g, ''));
}

export async function createChallenge(
  page: Page,
  opts: { to?: string; game?: string; mode?: string; stake?: number; rules?: string; teamSize?: number } = {},
) {
  await page.goto(`/challenges/new${opts.to ? `?to=${encodeURIComponent(opts.to)}` : ''}`);
  await page.selectOption('#game', opts.game ?? 'Halo Infinite');
  if (opts.teamSize) await page.selectOption('#team_size', String(opts.teamSize));
  if (opts.mode) await page.fill('#mode', opts.mode);
  if (opts.rules) await page.fill('#rules', opts.rules);
  await page.fill('#stake', String(opts.stake ?? 100));
  await page.click('button:has-text("Lock in entry")');
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}/);
  return page.url();
}

export async function accept(page: Page, url: string) {
  await page.goto(url);
  await page.click('button:has-text("Accept")');
  await expect(page.getByText('Match done? Report the result.')).toBeVisible();
}

export async function report(page: Page, url: string, outcome: 'won' | 'lost') {
  await page.goto(url);
  // 1v1 says "I won/lost"; team matches say "We won/lost" and every player votes.
  await page.getByRole('button', { name: new RegExp(`^(I|We) ${outcome}$`) }).click();
  await page.waitForLoadState('networkidle');
}

/** A real 1x1 PNG. Append a marker (e.g. "WINNER:A") to steer the fake Claude API. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
export const pngWith = (marker: string) => Buffer.concat([PNG, Buffer.from(marker)]);

export async function upload(page: Page, url: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto(url);
  await page.setInputFiles('#proof', file);
  await page.getByRole('button', { name: 'Upload proof' }).click();
  await page.waitForLoadState('networkidle');
}

/** Join one side of a team match. */
export async function joinTeam(page: Page, url: string, team: 'A' | 'B') {
  await page.goto(url);
  await page.click(`button:has-text("Join Team ${team}")`);
  await expect(page.getByRole('button', { name: /Join Team/ })).toHaveCount(0);
}
