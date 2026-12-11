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

  // A tiny match doesn't count (anti-farming): no reward yet.
  const tiny = await createChallenge(host.page, { to: friend.name, stake: 1 });
  await accept(friend.page, tiny);
  await report(friend.page, tiny, 'lost');
  expect(await balance(friend.page)).toBe(999);

  // The first real match (25+ credits) pays both sides.
  const url = await createChallenge(host.page, { to: friend.name, stake: 25 });
  await accept(friend.page, url);
  await report(friend.page, url, 'lost');
  expect(await balance(host.page)).toBe(1000 + 1 - 25 + 45 + 100);
  expect(await balance(friend.page)).toBe(999 - 25 + 100);

  // Second match pays no extra referral reward.
  const url2 = await createChallenge(host.page, { to: friend.name, stake: 25 });
  await accept(friend.page, url2);
  await report(friend.page, url2, 'lost');
  expect(await balance(friend.page)).toBe(1049);
});

test('one inviter earns at most 5 referral rewards a day', async ({ browser }) => {
  test.setTimeout(120_000);
  const host = await newPlayer(browser, 'ic');
  for (let i = 0; i < 6; i++) {
    const f = await newPlayer(browser, `i${i}`, { ref: host.name });
    const url = await createChallenge(host.page, { to: f.name, stake: 25 });
    await accept(f.page, url);
    await report(f.page, url, 'lost');
    await f.page.context().close();
  }
  // 6 wins of 45 net +20 each, plus 5 rewards (the 6th is capped).
  expect(await balance(host.page)).toBe(1000 + 6 * 20 + 5 * 100);
});
