import { test, expect } from '@playwright/test';

// Read-only checks safe to run against the live site on a schedule.
test('home, sign up and log in pages load', async ({ page }) => {
  for (const path of ['/', '/signup', '/login']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
});

test('QA account can log in and open every main page', async ({ page }) => {
  test.skip(!process.env.QA_USER || !process.env.QA_PASS, 'QA_USER and QA_PASS not set');
  await page.goto('/login');
  await page.fill('#username', process.env.QA_USER!);
  await page.fill('#password', process.env.QA_PASS!);
  await page.click('button:has-text("Log in")');
  await expect(page).toHaveURL(/\/$/);
  for (const path of ['/challenges', '/leaderboard', '/players', '/wallet', '/invite', '/settings']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
