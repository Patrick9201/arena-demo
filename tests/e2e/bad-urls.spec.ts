import { test, expect } from '@playwright/test';

// Malformed or made-up addresses must show a not-found page, never a server error (#14).
test('broken percent-encoding returns 404, not 500', async ({ request }) => {
  for (const path of ['/u/%E0%A4%A', '/c/%E0%A4%A', '/waitlist/%E0%A4%A', '/r/%E0%A4%A/x', '/r/x/%E0%A4%A', '/messages/%E0%A4%A']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

for (const path of ['/u/nobody_here_xyz', '/c/abc']) {
  test(`${path} shows not found instead of crashing`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res!.status()).toBeLessThan(500);
    await expect(page.getByText(/could not be found|not found|404/i).first()).toBeVisible();
  });
}

test('a proof address that is not a real id returns 404, not 500', async ({ request }) => {
  for (const id of ['------------------------------------', 'abc', '00000000-0000-0000-0000-000000000000']) {
    expect((await request.get(`/proof/${id}`)).status()).toBe(404);
  }
});
