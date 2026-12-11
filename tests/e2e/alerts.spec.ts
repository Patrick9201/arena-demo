import { test, expect } from '@playwright/test';
import { accept, createChallenge, joinTeam, newPlayer, report } from '../helpers';

test('a challenged player sees it in the nav and a Needs you list, until they act @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ala');
  const b = await newPlayer(browser, 'alb');
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toHaveCount(0);
  await expect(b.page.getByRole('banner').getByRole('link', { name: /needs? you/ })).toHaveCount(0);

  const url = await createChallenge(a.page, { to: b.name, game: 'Rocket League', stake: 15 });
  await b.page.goto('/');
  await expect(b.page.getByRole('banner').getByRole('link', { name: 'Matches (1 needs you)' })).toBeVisible();
  const box = b.page.getByTestId('needs-you');
  await expect(box).toContainText(`${a.name} challenged you`);
  await expect(box).toContainText('Rocket League · 15 cr');
  await box.getByRole('link', { name: /challenged you/ }).click();
  await expect(b.page).toHaveURL(url);

  // After accepting, both players are asked to report.
  await accept(b.page, url);
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toContainText(`Report your match vs ${a.name}`);
  await a.page.goto('/');
  await expect(a.page.getByTestId('needs-you')).toContainText(`Report your match vs ${b.name}`);

  // Reporting clears it for the reporter; a concession settles it for both.
  await report(b.page, url, 'lost');
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toHaveCount(0);
  await a.page.goto('/');
  await expect(a.page.getByTestId('needs-you')).toHaveCount(0);
  await expect(a.page.getByRole('banner').getByRole('link', { name: /needs? you/ })).toHaveCount(0);
});

test('open challenges to anyone and other players’ invites do not alert you', async ({ browser }) => {
  const a = await newPlayer(browser, 'ana');
  const b = await newPlayer(browser, 'anb');
  const c = await newPlayer(browser, 'anc');
  await createChallenge(a.page, { stake: 10 });
  await createChallenge(a.page, { to: c.name, stake: 10 });
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toHaveCount(0);
  // The challenger isn't alerted about their own pending invite either.
  await a.page.goto('/');
  await expect(a.page.getByTestId('needs-you')).toHaveCount(0);
});

test('team matches: every player is asked to report until they vote, and a joined invite stops alerting', async ({ browser }) => {
  const a = await newPlayer(browser, 'ata');
  const x = await newPlayer(browser, 'atx');
  const b = await newPlayer(browser, 'atb');
  const y = await newPlayer(browser, 'aty');
  const url = await createChallenge(a.page, { to: b.name, game: 'Call of Duty', mode: 'Search and Destroy', stake: 10, teamSize: 2 });
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toContainText(`${a.name} challenged you`);
  await expect(b.page.getByTestId('needs-you')).toContainText('Call of Duty · 2v2 · 10 cr');
  await joinTeam(b.page, url, 'B');
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toHaveCount(0);

  await joinTeam(x.page, url, 'A');
  await joinTeam(y.page, url, 'B');
  for (const [p, vs] of [[a, b], [x, b], [b, a], [y, a]] as const) {
    await p.page.goto('/');
    await expect(p.page.getByTestId('needs-you')).toContainText(`Report your match vs ${vs.name}`);
  }
  // A teammate's vote clears only their own alert.
  await report(x.page, url, 'won');
  await x.page.goto('/');
  await expect(x.page.getByTestId('needs-you')).toHaveCount(0);
  await a.page.goto('/');
  await expect(a.page.getByRole('banner').getByRole('link', { name: 'Matches (1 needs you)' })).toBeVisible();
});

test('after one side reports, the other is asked to confirm; a clash shows as disputed, newest first @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'aca');
  const b = await newPlayer(browser, 'acb');
  const older = await createChallenge(a.page, { to: b.name, game: 'Halo Infinite', stake: 10 });
  await accept(b.page, older);
  const newer = await createChallenge(a.page, { to: b.name, game: 'Rocket League', stake: 10 });
  await accept(b.page, newer);

  await report(b.page, newer, 'won');
  await a.page.goto('/');
  const box = a.page.getByTestId('needs-you');
  await expect(box.locator('li')).toHaveCount(2);
  await expect(box.locator('li').first()).toContainText(`${b.name} says they won. Confirm or dispute`);
  await expect(box.locator('li').first()).toContainText('Confirm');
  await expect(box.locator('li').nth(1)).toContainText(`Report your match vs ${b.name}`);
  await expect(a.page.getByRole('banner').getByRole('link', { name: 'Matches (2 need you)' })).toBeVisible();

  // Both claim the win: the match is disputed and both players see it.
  await report(a.page, newer, 'won');
  for (const [p, vs] of [[a, b], [b, a]] as const) {
    await p.page.goto('/');
    await expect(p.page.getByTestId('needs-you').locator('li').first()).toContainText(`Your match vs ${vs.name} is disputed`);
  }
});
