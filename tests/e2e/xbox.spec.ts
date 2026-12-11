import { test, expect, type Page } from '@playwright/test';
import { accept, balance, createChallenge, newPlayer } from '../helpers';

// Runs against the fake Microsoft/Xbox sign-in in tests/mocks/xbox.mjs.
const xuid = () => String(2_500_000_000_000_000 + Math.floor(Math.random() * 1e12));

/** Complete the (fake) Microsoft sign-in page. */
async function microsoftSignIn(page: Page, gamertag: string, id: string) {
  await expect(page.getByRole('heading', { name: 'Mock Microsoft sign-in' })).toBeVisible();
  await page.fill('#gtg', gamertag);
  await page.fill('#xid', id);
  await page.getByRole('button', { name: 'Accept' }).click();
}

async function verify(page: Page, gamertag: string, id: string) {
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Verify with Xbox' }).click();
  await microsoftSignIn(page, gamertag, id);
  await expect(page).toHaveURL(/\/settings\?xbox=linked/);
}

test('verify Xbox gamertag: badge on profile and matches, then log in with Xbox @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'xa');
  const b = await newPlayer(browser, 'xb');
  const id = xuid();
  await verify(a.page, a.name, id);
  await expect(a.page.getByText(`Verified as ${a.name}`)).toBeVisible();

  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByRole('main').getByText('Xbox verified')).toBeVisible();
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, url);
  await expect(b.page.getByRole('main').getByText('Xbox verified')).toHaveCount(1); // only A is verified

  // Log out, then back in with Xbox alone.
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto('/login');
  await fresh.getByRole('link', { name: 'Sign in with Xbox' }).click();
  await microsoftSignIn(fresh, a.name, id);
  await expect(fresh).toHaveURL(/\/$/);
  expect(await balance(fresh)).toBe(990);
  await fresh.goto('/settings');
  await expect(fresh.getByText(`Verified as ${a.name}`)).toBeVisible();
});

test('a different Xbox gamertag shows on the badge, and can be removed', async ({ browser }) => {
  const a = await newPlayer(browser, 'xc');
  await verify(a.page, 'Real Tag 77', xuid());
  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByRole('main').getByText('Xbox: Real Tag 77')).toBeVisible();
  await a.page.goto('/settings');
  await a.page.getByRole('button', { name: 'Remove Xbox verification' }).click();
  await expect(a.page.getByRole('link', { name: 'Verify with Xbox' })).toBeVisible();
  await a.page.goto(`/u/${a.name}`);
  await expect(a.page.getByRole('main').getByText(/Xbox/)).toHaveCount(0);
});

test('guards: one Xbox account per player, unknown Xbox account goes to sign up, no Xbox profile, cancel, forged callback', async ({ browser }) => {
  const a = await newPlayer(browser, 'xd');
  const b = await newPlayer(browser, 'xe');
  const id = xuid();
  await verify(a.page, 'Shared Tag', id);

  // Same Xbox account can't be verified on a second Arena account.
  await b.page.goto('/settings');
  await b.page.getByRole('link', { name: 'Verify with Xbox' }).click();
  await microsoftSignIn(b.page, 'Shared Tag', id);
  await expect(b.page.getByText('Xbox gamertag Shared Tag is already verified on another account.')).toBeVisible();

  // Signing in with an Xbox account nobody linked sends you to sign up, gamertag filled in.
  const anon = await (await browser.newContext()).newPage();
  await anon.goto('/login');
  await anon.getByRole('link', { name: 'Sign in with Xbox' }).click();
  await microsoftSignIn(anon, 'Brand New 1', xuid());
  await expect(anon).toHaveURL(/\/signup/);
  await expect(anon.getByText('No account is linked to Xbox gamertag Brand New 1 yet.')).toBeVisible();
  await expect(anon.locator('#username')).toHaveValue('Brand New 1');

  // Microsoft account with no Xbox profile.
  await b.page.goto('/settings');
  await b.page.getByRole('link', { name: 'Verify with Xbox' }).click();
  await microsoftSignIn(b.page, 'NoXbox', xuid());
  await expect(b.page.getByText("doesn't have an Xbox profile yet")).toBeVisible();

  // Cancel on the Microsoft page.
  await b.page.goto('/settings');
  await b.page.getByRole('link', { name: 'Verify with Xbox' }).click();
  await b.page.getByRole('button', { name: 'Cancel' }).click();
  await expect(b.page.getByText('Xbox sign-in was cancelled.')).toBeVisible();

  // A callback without our state cookie (CSRF / replay) is refused.
  await b.page.goto('/xbox/callback?code=forged&state=link.abc');
  await expect(b.page.getByText('That Xbox sign-in expired. Please try again.')).toBeVisible();
  await b.page.goto('/settings');
  await expect(b.page.getByRole('link', { name: 'Verify with Xbox' })).toBeVisible();
  expect(await balance(b.page)).toBe(1000);
});
