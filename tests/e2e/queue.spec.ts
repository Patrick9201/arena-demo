import { test, expect } from '@playwright/test';
import { newPlayer } from '../helpers';

async function joinQueue(page: import('@playwright/test').Page, streamer: string, stake: number) {
  await page.goto(`/q/${streamer}`);
  await page.getByRole('link', { name: `Challenge ${streamer}` }).click();
  await expect(page.locator('#to')).toHaveValue(streamer);
  await page.selectOption('#game', 'Call of Duty');
  await page.fill('#mode', 'Search and Destroy');
  await page.fill('#stake', String(stake));
  await page.click('button:has-text("Lock in entry")');
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}/);
}

test('viewers line up in order and the streamer plays them from the queue @mobile', async ({ browser }) => {
  const s = await newPlayer(browser, 'qs');
  const v1 = await newPlayer(browser, 'qv');
  const v2 = await newPlayer(browser, 'qw');

  // The streamer finds the queue from the invite page.
  await s.page.goto('/invite');
  await s.page.getByTestId('streamer-queue').getByRole('link', { name: 'Open my queue' }).click();
  await expect(s.page).toHaveURL(new RegExp(`/q/${s.name}$`));
  await expect(s.page.getByText('Nobody in line yet')).toBeVisible();

  await joinQueue(v1.page, s.name, 20);
  await joinQueue(v2.page, s.name, 30);

  await v2.page.goto(`/q/${s.name}`);
  await expect(v2.page.getByTestId('my-spot')).toHaveText("You're #2 in line");
  const rows = v2.page.getByTestId('queue').locator('li');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(v1.name);
  await expect(rows.nth(1)).toContainText(v2.name);
  await expect(v2.page.getByRole('button', { name: 'Play' })).toHaveCount(0);

  // The streamer plays #1 straight from the queue.
  await s.page.goto(`/q/${s.name}`);
  await s.page.getByTestId('queue').locator('li').nth(0).getByRole('button', { name: 'Play' }).click();
  await expect(s.page).toHaveURL(/\/c\/[0-9a-f-]{36}/);
  await expect(s.page.getByText('Match done? Report the result.')).toBeVisible();

  await s.page.goto(`/q/${s.name}`);
  await expect(s.page.getByTestId('now-playing')).toContainText(v1.name);
  await expect(s.page.getByTestId('queue').locator('li')).toHaveCount(1);
  await v2.page.goto(`/q/${s.name}`);
  await expect(v2.page.getByTestId('my-spot')).toHaveText("You're #1 in line");
});

test('visitors are sent to sign up with the streamer as referrer, and unknown queues 404', async ({ browser }) => {
  const s = await newPlayer(browser, 'qx');
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/q/${s.name}`);
  await visitor.getByRole('link', { name: 'Sign up to get in line' }).click();
  await expect(visitor).toHaveURL(new RegExp(`/signup\\?ref=${s.name}`));
  await visitor.goto('/q/nobody-here-zz9');
  await expect(visitor.getByText('Page not found')).toBeVisible();
});

test('a streamer without enough credits gets a clear error, not a crash', async ({ browser }) => {
  const s = await newPlayer(browser, 'qy');
  const v = await newPlayer(browser, 'qz');
  await joinQueue(v.page, s.name, 500);
  // The streamer locks most of their credits elsewhere first.
  await s.page.goto('/challenges/new');
  await s.page.selectOption('#game', 'Halo Infinite');
  await s.page.fill('#stake', '500');
  await s.page.click('button:has-text("Lock in entry")');
  await s.page.goto('/challenges/new');
  await s.page.selectOption('#game', 'Halo Infinite');
  await s.page.fill('#stake', '500');
  await s.page.click('button:has-text("Lock in entry")');
  await expect(s.page).toHaveURL(/\/c\//);
  await s.page.goto(`/q/${s.name}`);
  await s.page.getByRole('button', { name: 'Play' }).click();
  await expect(s.page.getByText('Not enough credits for this entry.')).toBeVisible();
});
