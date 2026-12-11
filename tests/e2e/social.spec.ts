import { test, expect } from '@playwright/test';
import { newPlayer } from '../helpers';

test('follow, see counts and lists, then unfollow @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'fa');
  const b = await newPlayer(browser, 'fb');
  await a.page.goto(`/u/${b.name}`);
  await a.page.click('button:has-text("Follow")');
  await expect(a.page.getByRole('button', { name: 'Following' })).toBeVisible();
  await expect(a.page.getByRole('link', { name: '1 followers' })).toBeVisible();

  await a.page.goto(`/u/${b.name}/followers`);
  await expect(a.page.getByRole('main').getByRole('link', { name: a.name })).toBeVisible();
  await a.page.goto(`/u/${a.name}/following`);
  await expect(a.page.getByRole('main').getByRole('link', { name: b.name })).toBeVisible();

  await a.page.goto(`/u/${b.name}`);
  await a.page.click('button:has-text("Following")');
  await expect(a.page.getByRole('button', { name: 'Follow' })).toBeVisible();
  await expect(a.page.getByRole('link', { name: '0 followers' })).toBeVisible();
});

test('player search finds people', async ({ browser }) => {
  const a = await newPlayer(browser, 'sa');
  const b = await newPlayer(browser, 'sb');
  await a.page.goto(`/players?q=${b.name}`);
  await expect(a.page.getByRole('main').getByRole('link', { name: b.name })).toBeVisible();
});

test('bio and amount privacy setting', async ({ browser }) => {
  const a = await newPlayer(browser, 'pa');
  const b = await newPlayer(browser, 'pb');
  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByText('Net from matches')).toHaveCount(0);

  await a.page.goto('/settings');
  await a.page.fill('#bio', 'Halo main, nights only');
  await a.page.check('input[name=show_amounts]');
  await a.page.click('button:has-text("Save")');
  await expect(a.page).toHaveURL(new RegExp(`/u/${a.name}`));

  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByText('Halo main, nights only')).toBeVisible();
  await expect(b.page.getByText('Net from matches')).toBeVisible();
});
