import { test, expect, type Page } from '@playwright/test';
import { accept, adminPage, balance, createChallenge, joinTeam, PASSWORD, PNG, report, tag, upload } from '../helpers';

// Runs after the desktop and mobile suites (its own project), because invite-only
// mode is site-wide and would block the other tests' sign-ups.
test.describe.configure({ mode: 'serial' });

let admin: Page;

async function setMode(on: boolean) {
  await admin.goto('/admin/invites');
  const now = (await admin.getByTestId('invite-mode').innerText()) === 'invite-only';
  if (now !== on) {
    await admin.getByRole('button', { name: on ? 'Make signup invite-only' : 'Open signup to everyone' }).click();
    await expect(admin.getByTestId('invite-mode')).toHaveText(on ? 'invite-only' : 'open to anyone');
  }
}

async function makeCode(note: string) {
  await admin.goto('/admin/invites');
  await admin.fill('#note', note);
  await admin.getByRole('button', { name: 'Make codes' }).click();
  const row = admin.getByTestId('invite-row').filter({ hasText: note }).first();
  return (await row.getByTestId('invite-code').innerText()).trim();
}

async function trySignup(page: Page, name: string, code?: string) {
  await page.goto(code ? `/signup?invite=${code}` : '/signup');
  await page.fill('#username', name);
  await page.fill('#password', PASSWORD);
  await page.check('input[name=age]');
  await page.click('button:has-text("Sign up")');
  await page.waitForLoadState('networkidle');
}

test.beforeAll(async ({ browser }) => {
  admin = await adminPage(browser);
});

test.afterAll(async () => {
  await setMode(false);
});

test('invite-only signup: no code is refused, a code works once, admin sees the tester', async ({ browser }) => {
  await setMode(true);
  const note = tag('note');
  const code = await makeCode(note);
  expect(code).toMatch(/^[A-Z2-9]{8}$/);

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto('/signup');
  await expect(stranger.getByText('You need an invite code to join')).toBeVisible();
  // Leave the field empty but get past the browser's required check.
  await stranger.locator('#invite').evaluate((el) => el.removeAttribute('required'));
  await stranger.fill('#username', tag('nocode'));
  await stranger.fill('#password', PASSWORD);
  await stranger.check('input[name=age]');
  await stranger.click('button:has-text("Sign up")');
  await expect(stranger.getByText('invite-only right now')).toBeVisible();

  const tester = await (await browser.newContext()).newPage();
  const name = tag('beta');
  await trySignup(tester, name, code.toLowerCase()); // codes are not case sensitive
  await expect(tester).toHaveURL(/\/$/);
  expect(await balance(tester)).toBe(1000);

  const again = await (await browser.newContext()).newPage();
  await trySignup(again, tag('dupe'), code);
  await expect(again.getByText('already been used')).toBeVisible();

  const bad = await (await browser.newContext()).newPage();
  await trySignup(bad, tag('bad'), 'NOTACODE');
  await expect(bad.getByText('not valid')).toBeVisible();

  await admin.goto('/admin/invites');
  const row = admin.getByTestId('invite-row').filter({ hasText: note });
  await expect(row.getByRole('link', { name })).toBeVisible();
});

test('open signup still works after the beta switch is turned off', async ({ browser }) => {
  await setMode(false);
  const page = await (await browser.newContext()).newPage();
  await trySignup(page, tag('open'));
  await expect(page).toHaveURL(/\/$/);
});

test('admin can delete an unused code; invites page is admin only', async ({ browser }) => {
  const note = tag('gone');
  const code = await makeCode(note);
  await admin.getByRole('button', { name: `Delete code ${code}` }).click();
  await expect(admin.getByTestId('invite-row').filter({ hasText: note })).toHaveCount(0);

  const player = await (await browser.newContext()).newPage();
  await trySignup(player, tag('np'));
  await player.goto('/admin/invites');
  await expect(player.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  await expect(player.getByRole('heading', { name: 'Beta invites' })).toBeHidden();
});

// Dress rehearsal of the private beta tester script (docs: Rematchr private beta kit).
// Two testers join with their own codes, then play a 1v1, a dispute and a rematch.
test('beta rehearsal: two testers run the whole script and the admin page tracks them', async ({ browser }) => {
  await setMode(true);
  const codeA = await makeCode(tag('pa'));
  const codeB = await makeCode(tag('pb'));
  expect(codeA).not.toBe(codeB);

  // 1. Sign up from the link: the code is already filled in.
  const a = { page: await (await browser.newContext()).newPage(), name: tag('ta') };
  const b = { page: await (await browser.newContext()).newPage(), name: tag('tb') };
  for (const [t, code] of [[a, codeA], [b, codeB]] as const) {
    await t.page.goto(`/signup?invite=${code}`);
    await expect(t.page.locator('#invite')).toHaveValue(code);
    await t.page.fill('#username', t.name);
    await t.page.fill('#password', PASSWORD);
    await t.page.check('input[name=age]');
    await t.page.click('button:has-text("Sign up")');
    await expect(t.page).toHaveURL(/\/$/);
    expect(await balance(t.page)).toBe(1000);
  }

  // 2. A 1v1: a wins 50.
  const m1 = await createChallenge(a.page, { to: b.name, stake: 50 });
  await accept(b.page, m1);
  await report(a.page, m1, 'won');
  await report(b.page, m1, 'lost');
  expect(await balance(a.page)).toBe(1040);
  expect(await balance(b.page)).toBe(950);

  // 4. A dispute: both claim the win, both upload proof, the admin gives it to b.
  const m2 = await createChallenge(b.page, { to: a.name, stake: 20 });
  await accept(a.page, m2);
  await report(a.page, m2, 'won');
  await report(b.page, m2, 'won');
  await expect(b.page.getByText('reported different winners')).toBeVisible();
  await upload(a.page, m2, { name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await upload(b.page, m2, { name: 'b.png', mimeType: 'image/png', buffer: PNG });
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${b.name} vs ${a.name}` });
  await card.getByRole('button', { name: `${b.name} won` }).click();
  await expect(admin.locator('.card', { hasText: `${b.name} vs ${a.name}` })).toHaveCount(0);
  expect(await balance(b.page)).toBe(950 - 20 + 36);

  // 5. Rematch: a runs back the dispute match, b accepts, a wins.
  await a.page.goto(m2);
  await a.page.click('button:has-text("Run it back")');
  await a.page.waitForURL((u) => /\/c\/[0-9a-f-]{36}$/.test(u.pathname) && u.href !== m2);
  const m3 = a.page.url();
  await accept(b.page, m3);
  await report(b.page, m3, 'lost');
  await a.page.goto(m3);
  await expect(a.page.getByTestId('rivalry')).toContainText(`${a.name} leads the series 2-1`);

  // Pat's beta page shows both testers' activity.
  await admin.goto('/admin/invites');
  for (const t of [a, b]) {
    const row = admin.getByTestId('invite-row').filter({ has: admin.getByRole('link', { name: t.name, exact: true }) });
    await expect(row.locator('td').nth(4)).toHaveText('3'); // matches
    await expect(row.locator('td').nth(5)).toHaveText('1'); // disputes
  }
});

// Step 3 of the tester script: all six testers play one 3v3 (captain A names captain B).
test('beta rehearsal: six invited testers play a 3v3 and every vote counts', async ({ browser }) => {
  test.setTimeout(90_000); // six sign-ups and a full match
  await setMode(true);
  const testers: { page: Page; name: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const code = await makeCode(tag(`t${i}`));
    const page = await (await browser.newContext()).newPage();
    const name = tag(`s${i}`);
    await trySignup(page, name, code);
    await expect(page).toHaveURL(/\/$/);
    testers.push({ page, name });
  }
  const [capA, a2, a3, capB, b2, b3] = testers;

  const url = await createChallenge(capA.page, { to: capB.name, teamSize: 3, stake: 50, mode: 'Search and Destroy' });
  await joinTeam(capB.page, url, 'B'); // the named opponent captains team B
  await joinTeam(a2.page, url, 'A');
  await joinTeam(b2.page, url, 'B');
  await joinTeam(a3.page, url, 'A');
  await joinTeam(b3.page, url, 'B');
  for (const t of testers) expect(await balance(t.page)).toBe(950);

  // Team A votes "we won"; two of three on team B are a majority, so their second vote settles it.
  // Entries 300, fee 30, 270 split three ways.
  for (const t of [capA, a2, a3]) await report(t.page, url, 'won');
  await report(b2.page, url, 'lost');
  await b3.page.goto(url);
  await expect(b3.page.getByTestId('team-vote')).toBeVisible(); // one loser alone doesn't settle it
  await report(b3.page, url, 'lost');
  await a3.page.goto(url);
  await expect(a3.page.getByText('Team A wins · 90 cr each')).toBeVisible();
  for (const t of [capA, a2, a3]) expect(await balance(t.page)).toBe(1040);
  for (const t of [capB, b2, b3]) expect(await balance(t.page)).toBe(950);

  // Pat's beta page counts the team match for every tester.
  await admin.goto('/admin/invites');
  for (const t of testers) {
    const row = admin.getByTestId('invite-row').filter({ has: admin.getByRole('link', { name: t.name, exact: true }) });
    await expect(row.locator('td').nth(4)).toHaveText('1');
    await expect(row.locator('td').nth(5)).toHaveText('0');
  }
});
