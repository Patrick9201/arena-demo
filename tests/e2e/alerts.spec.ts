import { test, expect } from '@playwright/test';
import { accept, createChallenge, joinTeam, newPlayer, report } from '../helpers';

test('a challenged player sees it in the nav and a Needs you list, until they act @mobile', async ({ browser }) => {
  const a = await newPlayer(browser, 'ala');
  const b = await newPlayer(browser, 'alb');
  await b.page.goto('/');
  await expect(b.page.getByTestId('needs-you')).toHaveCount(0);
  await expect(b.page.getByRole('banner').getByLabel(/need you/)).toHaveCount(0);

  const url = await createChallenge(a.page, { to: b.name, game: 'Rocket League', stake: 15 });
  await b.page.goto('/');
  await expect(b.page.getByRole('banner').getByLabel('1 need you')).toBeVisible();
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
  await expect(a.page.getByRole('banner').getByLabel(/need you/)).toHaveCount(0);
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
  await expect(a.page.getByRole('banner').getByLabel('1 need you')).toBeVisible();
});
