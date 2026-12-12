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

/** A JPEG-shaped file whose EXIF says it was taken at `when` ("2020:01:01 12:00:00"), with an optional offset. */
export function jpegTakenAt(when: string, offset?: string, marker = String(Math.random())) {
  const ascii = (s: string) => Buffer.from(s + '\0', 'ascii');
  const dto = ascii(when);
  const off = offset ? ascii(offset) : null;
  // Little-endian TIFF: header (8) + IFD0 with one entry pointing to the Exif IFD.
  const ifd0At = 8;
  const exifAt = ifd0At + 2 + 12 + 4;
  const n = off ? 2 : 1;
  const dataAt = exifAt + 2 + n * 12 + 4;
  const t = Buffer.alloc(dataAt + dto.length + (off ? off.length : 0));
  t.write('II', 0, 'ascii'); t.writeUInt16LE(42, 2); t.writeUInt32LE(ifd0At, 4);
  t.writeUInt16LE(1, ifd0At);
  t.writeUInt16LE(0x8769, ifd0At + 2); t.writeUInt16LE(4, ifd0At + 4); t.writeUInt32LE(1, ifd0At + 6); t.writeUInt32LE(exifAt, ifd0At + 10);
  t.writeUInt16LE(n, exifAt);
  t.writeUInt16LE(0x9003, exifAt + 2); t.writeUInt16LE(2, exifAt + 4); t.writeUInt32LE(dto.length, exifAt + 6); t.writeUInt32LE(dataAt, exifAt + 10);
  dto.copy(t, dataAt);
  if (off) {
    t.writeUInt16LE(0x9011, exifAt + 14); t.writeUInt16LE(2, exifAt + 16); t.writeUInt32LE(off.length, exifAt + 18); t.writeUInt32LE(dataAt + dto.length, exifAt + 22);
    off.copy(t, dataAt + dto.length);
  }
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), t]);
  const app1 = Buffer.alloc(4); app1.writeUInt16BE(0xffe1, 0); app1.writeUInt16BE(body.length + 2, 2);
  const com = Buffer.from(marker);
  const comHead = Buffer.alloc(4); comHead.writeUInt16BE(0xfffe, 0); comHead.writeUInt16BE(com.length + 2, 2);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, body, comHead, com, Buffer.from([0xff, 0xd9])]);
}
