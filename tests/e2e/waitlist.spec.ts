import { test, expect, type Page } from '@playwright/test';
import { adminPage, newPlayer, tag } from '../helpers';

function email(prefix: string) {
  return `${tag(prefix)}@example.com`.toLowerCase();
}

async function join(page: Page, opts: { email: string; gamertag?: string; state?: string; ref?: string; games?: string[]; rival?: string; query?: string }) {
  await page.goto(`/waitlist${opts.query ? `?${opts.query}` : opts.ref ? `?r=${opts.ref}` : ''}`);
  const form = page.getByRole('form', { name: 'Join the waitlist' });
  await form.getByLabel('Email', { exact: true }).fill(opts.email);
  await form.getByLabel('Gamertag').fill(opts.gamertag ?? tag('wl'));
  await form.getByLabel('State').selectOption(opts.state ?? 'TX');
  if (opts.rival) await form.getByLabel(/rival/i).fill(opts.rival);
  for (const g of opts.games ?? []) await form.getByText(g, { exact: true }).click();
  await form.getByLabel(/18 or older/).check();
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  await expect(page).toHaveURL(/\/waitlist\/[a-z0-9]+/);
  const share = await page.getByTestId('share-link').innerText();
  const position = Number((await page.getByTestId('position').innerText()).replace(/[^0-9]/g, ''));
  return { code: share.split('r=')[1], position };
}

test('landing page loads with the waitlist form and no app chrome @mobile', async ({ page }) => {
  await page.goto('/waitlist');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fair fights');
  await expect(page.getByRole('form', { name: 'Join the waitlist' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign up', exact: true })).toBeHidden();
  // FAQ opens.
  await page.getByText('Is it skill or luck?').click();
  await expect(page.getByText('skill-based head-to-head')).toBeVisible();
  // No horizontal scroll on any screen size.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('join the waitlist, see your spot and share link @mobile', async ({ page }) => {
  const addr = email('wj');
  const me = await join(page, { email: addr, games: ['Halo Infinite', 'NBA 2K'] });
  await expect(page.getByText("You're in")).toBeVisible();
  expect(me.position).toBeGreaterThan(0);
  await expect(page.getByTestId('referrals')).toHaveText('0');
  // The share link is a full address on the public site (APP_URL in production, this server here).
  const site = process.env.APP_URL || test.info().project.use.baseURL!;
  await expect(page.getByTestId('share-link')).toHaveText(`${site.replace(/\/+$/, '')}/waitlist?r=${me.code}`);
  // One-tap shares carry the referral code plus a channel tag.
  const xHref = decodeURIComponent((await page.getByRole('link', { name: 'Share on X' }).getAttribute('href'))!);
  expect(xHref).toContain('https://x.com/intent/post?text=');
  expect(xHref).toContain(`/waitlist?r=${me.code}&utm_source=x&utm_campaign=share`);
  const smsHref = decodeURIComponent((await page.getByRole('link', { name: 'Text a friend' }).getAttribute('href'))!);
  expect(smsHref).toMatch(/^sms:/);
  expect(smsHref).toContain(`/waitlist?r=${me.code}&utm_source=sms&utm_campaign=share`);

  // Joining again with the same email (any case) shows the same spot instead of a duplicate.
  await page.goto('/waitlist');
  const again = await join(page, { email: addr.toUpperCase() });
  expect(again.code).toBe(me.code);
  await expect(page.getByText('You were already on the list')).toBeVisible();
});

test('each friend who joins with your link moves you up', async ({ browser }) => {
  const ctx = () => browser.newContext().then((c) => c.newPage());
  const host = await join(await ctx(), { email: email('wh') });
  // Push the host down so there is room to move up.
  for (let i = 0; i < 6; i++) await join(await ctx(), { email: email('wf') });

  const friend = await ctx();
  await friend.goto(`/waitlist?r=${host.code}`);
  await expect(friend.getByText('called you out')).toBeVisible();
  await join(friend, { email: email('wr'), ref: host.code });

  const hostPage = await ctx();
  await hostPage.goto(`/waitlist/${host.code}`);
  await expect(hostPage.getByTestId('referrals')).toHaveText('1');
  const after = Number((await hostPage.getByTestId('position').innerText()).replace(/[^0-9]/g, ''));
  // Already first in line can't move up further.
  if (host.position > 1) expect(after).toBeLessThan(host.position);
  else expect(after).toBe(1);
});

test('waitlist form validates input and keeps what you typed', async ({ page }) => {
  await page.goto('/waitlist');
  const form = page.getByRole('form', { name: 'Join the waitlist' });
  // Skip the browser's own checks so the server rules are tested.
  await form.evaluate((f: HTMLFormElement) => (f.noValidate = true));
  await form.getByLabel('Email', { exact: true }).fill('not-an-email');
  await form.getByLabel('Gamertag').fill('KeepMe');
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  await expect(form.getByRole('alert')).toHaveText('Enter a valid email address.');
  await expect(form.getByLabel('Gamertag')).toHaveValue('KeepMe');

  // A bad rival gamertag is rejected and kept so it can be fixed.
  await form.getByLabel('Email', { exact: true }).fill(email('wv'));
  await form.getByLabel(/rival/i).fill('no!');
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  await expect(form.getByRole('alert')).toHaveText('Rival gamertag must be 3 to 20 letters, numbers, spaces, # or _.');
  await expect(form.getByLabel(/rival/i)).toHaveValue('no!');
  await form.getByLabel(/rival/i).fill('');

  await form.getByLabel('Email', { exact: true }).fill(email('wv'));
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  await expect(form.getByRole('alert')).toHaveText('Pick the state you live in.');

  await form.getByLabel('State').selectOption('CA');
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  await expect(form.getByRole('alert')).toHaveText('You must be 18 or older to join.');
  await expect(page).toHaveURL(/\/waitlist$/);
});

test('unknown waitlist code shows not found, bad referral code is ignored', async ({ page }) => {
  await page.goto('/waitlist/zzzzzzz');
  await expect(page.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  await page.goto('/waitlist?r=nope123');
  await expect(page.getByText('called you out')).toBeHidden();
});

test('admin sees the waitlist and exports CSV; players cannot', async ({ browser }) => {
  const addr = `=${email('wa')}`; // looks like a spreadsheet formula
  const rival = tag('rv');
  await join(await (await browser.newContext()).newPage(), { email: addr, state: 'NY', rival });

  const admin = await adminPage(browser);
  await admin.goto('/admin/waitlist');
  await expect(admin.getByRole('heading', { name: 'Waitlist' })).toBeVisible();
  await expect(admin.getByRole('cell', { name: addr })).toBeVisible();

  const csv = await (await admin.request.get('/admin/waitlist/export')).text();
  expect(csv.split('\r\n')[0]).toBe('position,gamertag,email,state,games,referrals,invited_by,rival,code,joined_at');
  expect(csv).toContain(`"'${addr}"`); // formula-looking cells are neutralized
  await expect(admin.getByRole('cell', { name: rival, exact: true })).toBeVisible();
  expect(csv).toContain(`"${rival}"`);

  const player = await newPlayer(browser, 'wn');
  await player.page.goto('/admin/waitlist');
  await expect(player.page.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  await expect(player.page.getByText(addr)).toBeHidden();
  expect((await player.page.request.get('/admin/waitlist/export')).status()).toBe(404);
});

test('new visitors at / land on the waitlist with their link details kept; the demo intro is at /demo @mobile', async ({ page }) => {
  await page.goto('/?utm_source=x&r=abc1234');
  await expect(page).toHaveURL(/\/waitlist\?utm_source=x&r=abc1234$/);
  await expect(page.getByRole('form', { name: 'Join the waitlist' })).toBeVisible();
  await page.getByRole('link', { name: 'Try the free demo' }).last().click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole('link', { name: /free credits/ })).toBeVisible();
});

test('after joining, the Discord invite is one tap away', async ({ page }) => {
  await join(page, { email: email('ws') });
  await expect(page.getByTestId('discord')).toHaveAttribute('href', /^https:\/\/discord\.gg\//);
});

test('analytics counts views and signups by source and campaign; players cannot see it', async ({ browser }) => {
  const campaign = tag('cmp').toLowerCase();
  const query = `utm_source=x&utm_campaign=${campaign}`;
  // One visitor views the tagged link and leaves, another views it and joins.
  for (const joins of [false, true]) {
    const page = await (await browser.newContext()).newPage();
    const viewed = page.waitForResponse((r) => r.url().includes('/api/waitlist-view'));
    if (joins) await join(page, { email: email('wu'), query });
    else await page.goto(`/waitlist?${query}`);
    await viewed;
  }

  const admin = await adminPage(browser);
  await admin.goto('/admin/waitlist');
  await admin.getByRole('link', { name: 'Analytics' }).click();
  await expect(admin.getByRole('heading', { name: 'Waitlist analytics' })).toBeVisible();
  await expect(admin.getByTestId('pace-status')).toBeVisible();
  await admin.getByRole('link', { name: 'All time' }).click();
  const row = admin.getByTestId('campaigns').getByRole('row').filter({ hasText: campaign });
  await expect(row.getByRole('cell')).toHaveText([campaign, 'x', '2', '1', '50%']);
  await expect(admin.getByTestId('sources').getByRole('row').filter({ has: admin.getByRole('cell', { name: 'x', exact: true }) })).toBeVisible();

  const player = await newPlayer(browser, 'wq');
  await player.page.goto('/admin/analytics');
  await expect(player.page.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  await expect(player.page.getByText(campaign)).toBeHidden();
});

test('on a phone, a form error scrolls into view and takes focus after tapping Claim my spot @mobile', async ({ page }) => {
  await page.goto('/waitlist');
  const form = page.getByRole('form', { name: 'Join the waitlist' });
  await form.evaluate((f: HTMLFormElement) => (f.noValidate = true));
  await form.getByLabel('Email', { exact: true }).fill('not-an-email');
  await form.getByRole('button', { name: 'Claim my spot' }).click();
  const alert = form.getByRole('alert');
  await expect(alert).toHaveText('Enter a valid email address.');
  await expect(alert).toBeFocused();
  await expect(alert).toBeInViewport();
});
