import { test, expect, type Page } from '@playwright/test';
import { accept, adminPage, createChallenge, newPlayer, report } from '../helpers';

async function follow(page: Page, name: string) {
  await page.goto(`/u/${name}`);
  await page.locator('main form button').first().click();
  await page.waitForLoadState('networkidle');
}

test('friend requests: follow, accept from the Friends page, then chat @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'fra');
  const b = await newPlayer(browser, 'frb');

  // Not connected yet: no Message button, and the conversation page offers Add friend.
  await a.page.goto(`/u/${b.name}`);
  await expect(a.page.getByRole('main').getByRole('link', { name: 'Message', exact: true })).toHaveCount(0);
  await a.page.goto(`/messages/${b.name}`);
  await expect(a.page.getByText('You can message friends')).toBeVisible();
  await a.page.getByRole('button', { name: 'Add friend' }).click();
  await expect(a.page.getByText('Friend request sent')).toBeVisible();

  // b sees the request, with a badge on the Friends tab, and accepts.
  await b.page.goto('/friends');
  await expect(b.page.getByTestId('requests')).toContainText(a.name);
  await b.page.getByRole('button', { name: `Accept friend request from ${a.name}` }).click();
  await expect(b.page.getByTestId('friends')).toContainText(a.name);
  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByRole('button', { name: 'Friends ✓' })).toBeVisible();

  // Message from the friends list.
  await b.page.goto('/friends');
  await b.page.getByRole('link', { name: `Message ${a.name}` }).click();
  await b.page.fill('#body', 'Halo tonight at 9? Bo3.');
  await b.page.click('button:has-text("Send")');
  await expect(b.page.getByTestId('thread')).toContainText('Halo tonight at 9? Bo3.');

  // a gets an unread badge in the nav and inbox, which clears after reading.
  await a.page.goto('/');
  await expect(a.page.getByRole('banner').getByLabel('1 unread')).toBeVisible();
  await a.page.goto('/messages');
  await expect(a.page.getByTestId('conversations')).toContainText(b.name);
  await a.page.getByTestId('conversations').getByRole('link', { name: new RegExp(b.name) }).click();
  await expect(a.page.getByTestId('thread')).toContainText('Halo tonight at 9? Bo3.');
  await a.page.fill('#body', "You're on.");
  await a.page.click('button:has-text("Send")');
  await expect(a.page.getByTestId('thread')).toContainText("You're on.");
  await a.page.goto('/');
  await expect(a.page.getByRole('banner').getByLabel(/unread/)).toHaveCount(0);
});

test('past opponents can message without being friends, but only after a finished match', async ({ browser }) => {
  const a = await newPlayer(browser, 'poa');
  const b = await newPlayer(browser, 'pob');
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, url);
  await b.page.goto(`/u/${a.name}`);
  await expect(b.page.getByRole('main').getByRole('link', { name: 'Message', exact: true })).toHaveCount(0);
  await report(b.page, url, 'lost');
  await b.page.goto(`/u/${a.name}`);
  await b.page.getByRole('main').getByRole('link', { name: 'Message', exact: true }).click();
  await expect(b.page.getByText('Past opponent')).toBeVisible();
  await b.page.fill('#body', 'GG, add me on Xbox');
  await b.page.click('button:has-text("Send")');
  await expect(b.page.getByTestId('thread')).toContainText('GG, add me on Xbox');
});

test('strangers cannot message, and a block stops messages both ways', async ({ browser }) => {
  const a = await newPlayer(browser, 'bla');
  const b = await newPlayer(browser, 'blb');
  // A stranger forcing the form gets a clear error.
  await a.page.goto(`/messages/${b.name}`);
  await expect(a.page.locator('#body')).toHaveCount(0);

  await follow(a.page, b.name);
  await follow(b.page, a.name);
  await b.page.goto(`/messages/${a.name}`);
  await b.page.getByRole('button', { name: 'Block' }).click();
  await expect(b.page.getByText("You can't message this player.")).toBeVisible();
  await a.page.goto(`/messages/${b.name}`);
  await expect(a.page.getByText("You can't message this player.")).toBeVisible();
  await expect(a.page.locator('#body')).toHaveCount(0);

  // Unblocking doesn't restore the friendship: they have to add each other again.
  await b.page.getByRole('button', { name: 'Unblock' }).click();
  await expect(b.page.getByRole('button', { name: 'Add friend' })).toBeVisible();
  await expect(b.page.locator('#body')).toHaveCount(0);
});

test('empty and too-long messages are rejected', async ({ browser }) => {
  const a = await newPlayer(browser, 'ema');
  const b = await newPlayer(browser, 'emb');
  await follow(a.page, b.name);
  await follow(b.page, a.name);
  await a.page.goto(`/messages/${b.name}`);
  await a.page.locator('#body').evaluate((el: HTMLTextAreaElement) => { el.removeAttribute('required'); el.removeAttribute('maxlength'); });
  await a.page.click('button:has-text("Send")');
  await expect(a.page.getByText('Write a message first.')).toBeVisible();
  await a.page.locator('#body').evaluate((el: HTMLTextAreaElement) => { el.removeAttribute('required'); el.removeAttribute('maxlength'); });
  await a.page.fill('#body', 'x'.repeat(1001));
  await a.page.click('button:has-text("Send")');
  await expect(a.page.getByText('Messages can be up to 1000 characters.')).toBeVisible();
});

test('report a player, and an admin reviews it; blocking also ends the friendship', async ({ browser }) => {
  test.setTimeout(90_000);
  const a = await newPlayer(browser, 'rea');
  const b = await newPlayer(browser, 'reb');
  await follow(a.page, b.name);
  await follow(b.page, a.name);
  await b.page.goto(`/messages/${a.name}`);
  await b.page.fill('#body', 'you are trash');
  await b.page.click('button:has-text("Send")');
  await expect(b.page.getByTestId('thread')).toContainText('you are trash');

  await a.page.goto(`/messages/${b.name}`);
  await a.page.getByText(`Report ${b.name}`).click();
  await a.page.selectOption('#reason', 'Harassment or hate');
  await a.page.fill('#details', 'insults after the match');
  await a.page.click('button:has-text("Send report")');
  await expect(a.page.getByRole('status')).toContainText('An admin will review your report');

  const admin = await adminPage(browser);
  await admin.goto('/admin/reports');
  const card = admin.getByTestId('reports').locator('li', { hasText: `${b.name} reported by ${a.name}` });
  await expect(card).toContainText('Harassment or hate');
  await expect(card).toContainText('you are trash');
  await card.getByRole('button', { name: 'Mark reviewed' }).click();
  await expect(admin.getByTestId('reports').locator('li', { hasText: `${b.name} reported by ${a.name}` })).toHaveCount(0);

  // Block ends the friendship both ways.
  await a.page.goto(`/messages/${b.name}`);
  await a.page.getByRole('button', { name: 'Block' }).click();
  await expect(a.page.getByRole('button', { name: 'Unblock' })).toBeVisible();
  await a.page.goto('/friends');
  await expect(a.page.getByTestId('friends')).toHaveCount(0);
  await b.page.goto('/friends');
  await expect(b.page.getByText(a.name)).toHaveCount(0);
});

test('non-admins cannot open the reports queue, and messages are rate limited', async ({ browser }) => {
  test.setTimeout(120_000);
  const a = await newPlayer(browser, 'rla');
  const b = await newPlayer(browser, 'rlb');
  await a.page.goto('/admin/reports');
  await expect(a.page).not.toHaveURL(/admin/);
  await follow(a.page, b.name);
  await follow(b.page, a.name);
  for (let i = 0; i < 20; i++) {
    await a.page.goto(`/messages/${b.name}`);
    await a.page.fill('#body', `msg ${i}`);
    await a.page.click('button:has-text("Send")');
    await expect(a.page.getByTestId('thread')).toContainText(`msg ${i}`);
  }
  await a.page.fill('#body', 'one too many');
  await a.page.click('button:has-text("Send")');
  await expect(a.page.getByText('Slow down a little')).toBeVisible();
});
