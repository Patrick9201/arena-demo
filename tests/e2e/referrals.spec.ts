import { test, expect } from '@playwright/test';
import { accept, balance, createChallenge, newPlayer, report } from '../helpers';

test('invite link: auto-follow, and both get 100 after the first match only', async ({ browser }) => {
  const host = await newPlayer(browser, 'ih');
  await host.page.goto('/invite');
  await expect(host.page.getByText(`/signup?ref=${host.name}`)).toBeVisible();

  const friend = await newPlayer(browser, 'if', { ref: host.name });
  await friend.page.goto(`/u/${friend.name}`);
  await expect(friend.page.getByRole('link', { name: '1 followers' })).toBeVisible();
  expect(await balance(host.page)).toBe(1000); // nothing paid on sign-up

  const url = await createChallenge(host.page, { to: friend.name, stake: 10 });
  await accept(friend.page, url);
  await report(friend.page, url, 'lost');
  expect(await balance(host.page)).toBe(1000 - 10 + 18 + 100);
  expect(await balance(friend.page)).toBe(1000 - 10 + 100);

  // Second match pays no extra referral reward.
  const url2 = await createChallenge(host.page, { to: friend.name, stake: 10 });
  await accept(friend.page, url2);
  await report(friend.page, url2, 'lost');
  expect(await balance(friend.page)).toBe(1080);
});
