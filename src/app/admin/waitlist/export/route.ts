import { currentUser, isAdmin } from '@/lib/auth';
import { waitlistAll } from '@/lib/waitlist';

/** Quote a CSV cell, and stop spreadsheet apps from running cells that start like formulas. */
function cell(v: unknown) {
  let s = v instanceof Date ? v.toISOString() : String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  const me = await currentUser();
  if (!isAdmin(me)) return new Response('Not found', { status: 404 });
  const rows = await waitlistAll();
  const header = ['position', 'gamertag', 'email', 'state', 'games', 'referrals', 'invited_by', 'rival', 'code', 'joined_at'];
  const lines = rows.map((r) =>
    [r.position, r.gamertag, r.email, r.state, r.games.join('; '), r.referrals, r.referrer, r.rival, r.code, r.created_at].map(cell).join(','),
  );
  return new Response([header.join(','), ...lines].join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="rematchr-waitlist.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
