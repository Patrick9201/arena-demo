import { test, expect } from '@playwright/test';

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'playrematchr@gmail.com';
const PAGES = [
  { path: '/terms', heading: 'Terms of Service', footer: 'Terms' },
  { path: '/privacy', heading: 'Privacy Policy', footer: 'Privacy' },
  { path: '/fair-play', heading: 'Fair Play and Code of Conduct', footer: 'Fair Play' },
  { path: '/dispute-rules', heading: 'Dispute rules', footer: 'Dispute rules' },
];

for (const p of PAGES) {
  test(`${p.heading} page is public, marked draft and links support @mobile`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: p.footer, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${p.path}$`));
    await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible();
    await expect(page.getByRole('note')).toContainText('Draft');
    await expect(page.getByRole('note')).toContainText('lawyer');
    await expect(page.getByRole('main').getByRole('link', { name: SUPPORT })).toHaveAttribute('href', `mailto:${SUPPORT}`);
  });
}

test('help page shows support contact and answers FAQs @mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Help', exact: true }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { name: 'Contact support' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: SUPPORT }).first()).toHaveAttribute('href', new RegExp(`^mailto:${SUPPORT}`));
  await expect(page.getByRole('main').getByRole('link', { name: /Discord/ })).toHaveAttribute('href', /^https:\/\/discord\.gg\//);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Discord', exact: true })).toHaveAttribute('href', /^https:\/\/discord\.gg\//);

  const answer = page.getByText('This demo uses play credits only');
  await expect(answer).toBeHidden();
  await page.getByText('Is this real money?').click();
  await expect(answer).toBeVisible();

  await page.getByText('What if we both say we won?').click();
  await page.getByRole('main').getByRole('link', { name: 'dispute rules', exact: true }).click();
  await expect(page).toHaveURL(/\/dispute-rules$/);
});

test('signup links to the terms', async ({ page }) => {
  await page.goto('/signup');
  await page.getByRole('main').getByRole('link', { name: 'Terms' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
});

test('help explains how to report and block a player', async ({ page }) => {
  await page.goto('/help');
  await page.getByText('How do I stop someone messaging me?').click();
  await expect(page.getByText(/tap Block/).first()).toBeVisible();
  await page.getByText('Someone is cheating or abusive. What do I do?').click();
  await expect(page.getByText(/tap Report/).first()).toBeVisible();
});
