import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { waitlistAll } from '@/lib/waitlist';

export default async function AdminWaitlist() {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const rows = await waitlistAll();
  const referred = rows.filter((r) => r.referrer).length;
  const byState = Object.entries(
    rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.state]: (m[r.state] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Waitlist</h1>
        <div className="flex gap-2">
          <Link href="/admin" className="btn-ghost">Disputes</Link>
          <Link href="/admin/analytics" className="btn-ghost">Analytics</Link>
          <Link href="/admin/invites" className="btn-ghost">Beta invites</Link>
          <a href="/admin/waitlist/export" className="btn-primary" download>Export CSV</a>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="card"><p className="text-xs uppercase text-muted">Signups</p><p className="text-2xl font-black" data-testid="wl-total">{rows.length}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">Via referral</p><p className="text-2xl font-black">{referred}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">Top states</p><p className="text-sm font-semibold">{byState.map(([s, n]) => `${s} ${n}`).join(' · ') || '–'}</p></div>
      </div>
      {rows.length === 0 ? (
        <p className="text-muted">Nobody on the waitlist yet. Share <Link href="/waitlist" className="text-brand underline underline-offset-2">/waitlist</Link>.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-panel text-xs uppercase text-muted">
              <tr><th className="p-2">#</th><th className="p-2">Gamertag</th><th className="p-2">Email</th><th className="p-2">State</th><th className="p-2">Refs</th><th className="p-2">Invited by</th><th className="p-2">Rival</th><th className="p-2">Games</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="p-2 font-semibold">{r.position}</td>
                  <td className="p-2">{r.gamertag}</td>
                  <td className="p-2">{r.email}</td>
                  <td className="p-2">{r.state}</td>
                  <td className="p-2">{r.referrals}</td>
                  <td className="p-2 text-muted">{r.referrer ?? ''}</td>
                  <td className="p-2">{r.rival ?? ''}</td>
                  <td className="p-2 text-muted">{r.games.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
