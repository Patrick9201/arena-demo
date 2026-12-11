import { test, expect, type Page } from '@playwright/test';
import { accept, balance, createChallenge, newPlayer, report } from '../helpers';

type P = { page: Page; name: string };

/** One finished 1v1: the loser posts it to the winner, the winner accepts, the loser concedes. */
async function play(winner: P, loser: P, stake = 25) {
  const url = await createChallenge(loser.page, { to: winner.name, stake });
  await accept(winner.page, url);
  await report(loser.page, url, 'lost');
}

// Anti-farming (#12): the reward waits until the invited player finishes 3 matches of 25+ credits
// against 2 different opponents, not counting the inviter or anyone else the inviter brought in.
test('invite link: auto-follow, and both get 100 only after real play against others', async ({ browser }) => {
  test.setTimeout(120_000);
  const host = await newPlayer(browser, 'ih');
  await host.page.goto('/invite');
  await expect(host.page.getByText(`/signup?ref=${host.name}`)).toBeVisible();

  const friend = await newPlayer(browser, 'if', { ref: host.name });
  await friend.page.goto(`/u/${friend.name}`);
  await expect(friend.page.getByRole('link', { name: '1 followers' })).toBeVisible();
  expect(await balance(host.page)).toBe(1000); // nothing paid on sign-up

  const alt = await newPlayer(browser, 'ia', { ref: host.name });
  const o1 = await newPlayer(browser, 'io');
  const o2 = await newPlayer(browser, 'ip');

  await play(host, friend); // against the inviter: doesn't count
  await play(alt, friend); // against another player the inviter brought in: doesn't count
  await play(o1, friend);
  await play(o1, friend); // 2 matches, 1 opponent: not yet
  await play(o2, friend, 1); // too small to count
  expect(await balance(host.page)).toBe(1000 + 20); // just the one win against friend
  expect(await balance(friend.page)).toBe(1000 - 25 * 4 - 1);

  await play(o2, friend); // 3rd qualifying match, 2nd opponent: both sides paid
  expect(await balance(host.page)).toBe(1020 + 100);
  expect(await balance(friend.page)).toBe(1000 - 25 * 5 - 1 + 100);

  // Paid once only.
  await play(o1, friend);
  expect(await balance(friend.page)).toBe(1000 - 25 * 6 - 1 + 100);
  expect(await balance(host.page)).toBe(1120);
});

test('one inviter earns at most 5 referral rewards a day', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await newPlayer(browser, 'ic');
  const o1 = await newPlayer(browser, 'iq');
  const o2 = await newPlayer(browser, 'ir');
  for (let i = 0; i < 6; i++) {
    const f = await newPlayer(browser, `i${i}`, { ref: host.name });
    await play(o1, f);
    await play(o2, f);
    await play(o1, f);
    await f.page.context().close();
  }
  // 5 rewards; the 6th waits for tomorrow.
  expect(await balance(host.page)).toBe(1000 + 5 * 100);
});
