import { test, expect } from '@playwright/test';
import { PASSWORD, login, signup, tag } from '../helpers';

test.describe('accounts', () => {
  test('sign up gives 1,000 credits and shows the dashboard @mobile', async ({ page }) => {
    await signup(page, tag('new'));
    await expect(page.getByRole('link', { name: '+ New challenge' })).toBeVisible();
    await expect(page.getByRole('link', { name: '1,000 cr' })).toBeVisible();
  });

  test('log out and log back in', async ({ page }) => {
    const name = tag('back');
    await signup(page, name);
    await page.click('button:has-text("Log out")');
    // Logged-out visitors land on the waitlist page.
    await expect(page).toHaveURL(/\/waitlist$/);
    await expect(page.getByRole('form', { name: 'Join the waitlist' })).toBeVisible();
    await login(page, name);
    await expect(page.getByRole('link', { name })).toBeVisible();
  });

  test('wrong password is rejected', async ({ page }) => {
    const name = tag('wp');
    await signup(page, name);
    await page.click('button:has-text("Log out")');
    await page.goto('/login');
    await page.fill('#username', name);
    await page.fill('#password', 'not-the-password');
    await page.click('button:has-text("Log in")');
    await expect(page.getByText('Wrong gamertag or password.')).toBeVisible();
  });

  test('duplicate gamertag is rejected, case-insensitively', async ({ browser }) => {
    const name = tag('dup');
    await signup(await (await browser.newContext()).newPage(), name);
    const page = await (await browser.newContext()).newPage();
    await page.goto('/signup');
    await page.fill('#username', name.toUpperCase());
    await page.fill('#password', PASSWORD);
    await page.check('input[name=age]');
    await page.click('button:has-text("Sign up")');
    await expect(page.getByText('That gamertag is already taken.')).toBeVisible();
  });

  test('pages that need an account send you to log in', async ({ page }) => {
    for (const path of ['/wallet', '/challenges/new', '/settings', '/invite', '/challenges']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('admin page is hidden from normal players', async ({ page }) => {
    await signup(page, tag('na'));
    await page.goto('/admin');
    // The page streams, so the status code is 200; what matters is that no dispute tools render.
    await expect(page.getByText('Page not found')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Disputes' })).toHaveCount(0);
  });
});
