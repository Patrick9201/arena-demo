import { test, expect } from '@playwright/test';
import { accept, adminPage, createChallenge, jpegTakenAt, newPlayer, pngWith, report, upload } from '../helpers';
import { exifTakenAt } from '../../src/lib/exif';

test('EXIF reader finds the taken time, with and without an offset', () => {
  expect(exifTakenAt(jpegTakenAt('2020:01:02 03:04:05'))).toEqual({ at: new Date('2020-01-02T03:04:05Z'), tzKnown: false });
  expect(exifTakenAt(jpegTakenAt('2020:01:02 03:04:05', '-05:00'))).toEqual({ at: new Date('2020-01-02T08:04:05Z'), tzKnown: true });
  expect(exifTakenAt(pngWith('x'))).toBeNull();
  expect(exifTakenAt(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 1]))).toBeNull();
  expect(exifTakenAt(jpegTakenAt('garbage'))).toBeNull();
});

test('a screenshot reused from another match is flagged on the later upload only', async ({ browser }) => {
  const a = await newPlayer(browser, 'ha');
  const b = await newPlayer(browser, 'hb');
  const c = await newPlayer(browser, 'hc');
  const img = { name: 'win.png', mimeType: 'image/png', buffer: pngWith(`dup-${Date.now()}-${Math.random()}`) };

  const first = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, first);
  await upload(a.page, first, img);
  await expect(a.page.getByRole('img', { name: `Proof from ${a.name}` })).toBeVisible();
  await expect(a.page.getByTestId('proof-flag-dup')).toHaveCount(0);

  // C reuses A's screenshot in a different match.
  const second = await createChallenge(c.page, { to: b.name, stake: 10 });
  await accept(b.page, second);
  await upload(c.page, second, img);
  await expect(c.page.getByTestId('proof-flag-dup')).toHaveText(`Same image was used before, in another match (by ${a.name}).`);

  // B copies C's screenshot within the same match and the admin sees both flags.
  await upload(b.page, second, img);
  await report(b.page, second, 'won');
  await report(c.page, second, 'won');
  const admin = await adminPage(browser);
  await admin.goto('/admin');
  const card = admin.locator('.card', { hasText: `${c.name} vs ${b.name}` });
  await expect(card.getByTestId('proof-flag-dup')).toHaveCount(2);
  await expect(card.getByText(`Same image ${c.name} uploaded earlier in this match.`)).toBeVisible();

  // The first match's proof stays clean.
  await a.page.goto(first);
  await expect(a.page.getByTestId('proof-flag-dup')).toHaveCount(0);
});

test('a photo dated before the match started is flagged; a fresh one is not', async ({ browser }) => {
  const a = await newPlayer(browser, 'da');
  const b = await newPlayer(browser, 'db');
  const url = await createChallenge(a.page, { to: b.name, stake: 10 });
  await accept(b.page, url);

  await upload(a.page, url, { name: 'old.jpg', mimeType: 'image/jpeg', buffer: jpegTakenAt('2021:06:01 20:00:00', '+00:00') });
  await expect(a.page.getByTestId('proof-flag-date')).toHaveText('Photo dated 2021-06-01, before this match started.');

  const now = new Date(Date.now() + 60_000).toISOString().replace(/-/g, ':').replace('T', ' ').slice(0, 19);
  await upload(b.page, url, { name: 'new.jpg', mimeType: 'image/jpeg', buffer: jpegTakenAt(now, '+00:00') });
  await expect(b.page.getByRole('img', { name: `Proof from ${b.name}` })).toBeVisible();
  await expect(b.page.getByTestId('proof-flag-date')).toHaveCount(1);
});
