import { test, expect, type Page } from '@playwright/test';
import { adminPage, balance, PASSWORD, tag } from '../helpers';

// Runs after the desktop and mobile suites (its own project), because invite-only
// mode is site-wide and would block the other tests' sign-ups.
test.describe.configure({ mode: 'serial' });

let admin: Page;

async function setMode(on: boolean) {
  await admin.goto('/admin/invites');
  const now = (await admin.getByTestId('invite-mode').innerText()) === 'invite-only';
  if (now !== on) {
    await admin.getByRole('button', { name: on ? 'Make signup invite-only' : 'Open signup to everyone' }).click();
    await expect(admin.getByTestId('invite-mode')).toHaveText(on ? 'invite-only' : 'open to anyone');
  }
}

async function makeCode(note: string) {
  await admin.goto('/admin/invites');
  await admin.fill('#note', note);
  await admin.getByRole('button', { name: 'Make codes' }).click();
  const row = admin.getByTestId('invite-row').filter({ hasText: note }).first();
  return (await row.getByTestId('invite-code').innerText()).trim();
}

async function trySignup(page: Page, name: string, code?: string) {
  await page.goto(code ? `/signup?invite=${code}` : '/signup');
  await page.fill('#username', name);
  await page.fill('#password', PASSWORD);
  await page.check('input[name=age]');
  await page.click('button:has-text("Sign up")');
  await page.waitForLoadState('networkidle');
}

test.beforeAll(async ({ browser }) => {
  admin = await adminPage(browser);
});

test.afterAll(async () => {
  await setMode(false);
});

test('invite-only signup: no code is refused, a code works once, admin sees the tester', async ({ browser }) => {
  await setMode(true);
  const note = tag('note');
  const code = await makeCode(note);
  expect(code).toMatch(/^[A-Z2-9]{8}$/);

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto('/signup');
  await expect(stranger.getByText('You need an invite code to join')).toBeVisible();
  // Leave the field empty but get past the browser's required check.
  await stranger.locator('#invite').evaluate((el) => el.removeAttribute('required'));
  await stranger.fill('#username', tag('nocode'));
  await stranger.fill('#password', PASSWORD);
  await stranger.check('input[name=age]');
  await stranger.click('button:has-text("Sign up")');
  await expect(stranger.getByText('invite-only right now')).toBeVisible();

  const tester = await (await browser.newContext()).newPage();
  const name = tag('beta');
  await trySignup(tester, name, code.toLowerCase()); // codes are not case sensitive
  await expect(tester).toHaveURL(/\/$/);
  expect(await balance(tester)).toBe(1000);

  const again = await (await browser.newContext()).newPage();
  await trySignup(again, tag('dupe'), code);
  await expect(again.getByText('already been used')).toBeVisible();

  const bad = await (await browser.newContext()).newPage();
  await trySignup(bad, tag('bad'), 'NOTACODE');
  await expect(bad.getByText('not valid')).toBeVisible();

  await admin.goto('/admin/invites');
  const row = admin.getByTestId('invite-row').filter({ hasText: note });
  await expect(row.getByRole('link', { name })).toBeVisible();
});

test('open signup still works after the beta switch is turned off', async ({ browser }) => {
  await setMode(false);
  const page = await (await browser.newContext()).newPage();
  await trySignup(page, tag('open'));
  await expect(page).toHaveURL(/\/$/);
});

test('admin can delete an unused code; invites page is admin only', async ({ browser }) => {
  const note = tag('gone');
  const code = await makeCode(note);
  await admin.getByRole('button', { name: `Delete code ${code}` }).click();
  await expect(admin.getByTestId('invite-row').filter({ hasText: note })).toHaveCount(0);

  const player = await (await browser.newContext()).newPage();
  await trySignup(player, tag('np'));
  await player.goto('/admin/invites');
  await expect(player.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  await expect(player.getByRole('heading', { name: 'Beta invites' })).toBeHidden();
});
