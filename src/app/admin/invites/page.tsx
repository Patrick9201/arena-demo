import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { betaInvites, inviteOnly } from '@/lib/beta';
import { createInvites, revokeInvite, setInviteOnly } from '@/lib/beta-actions';

function when(d: Date | null) {
  return d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
}

/** Private beta: invite-only switch, single-use codes, and what each tester has done. */
export default async function AdminInvites() {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const [rows, on] = await Promise.all([betaInvites(), inviteOnly()]);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const h = site ? null : await headers();
  const host = h ? h.get('x-forwarded-host') ?? h.get('host') ?? '' : '';
  const origin = site ?? (host ? `${h!.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}` : '');
  const used = rows.filter((r) => r.username);
  const active = used.filter((r) => r.matches > 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Beta invites</h1>
        <div className="flex gap-2">
          <Link href="/admin" className="btn-ghost">Disputes</Link>
          <Link href="/admin/waitlist" className="btn-ghost">Waitlist</Link>
          <Link href="/admin/promos" className="btn-ghost">Promos</Link>
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">
            Signup is <span data-testid="invite-mode" className={on ? 'text-brand' : ''}>{on ? 'invite-only' : 'open to anyone'}</span>
          </p>
          <p className="text-sm text-muted">{on ? 'New accounts need one of the codes below.' : 'Anyone with the link can make an account. Codes still work.'}</p>
        </div>
        <form action={setInviteOnly}>
          <input type="hidden" name="value" value={on ? 'off' : 'on'} />
          <button className={on ? 'btn-ghost' : 'btn-primary'}>{on ? 'Open signup to everyone' : 'Make signup invite-only'}</button>
        </form>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="card"><p className="text-xs uppercase text-muted">Codes</p><p className="text-2xl font-black">{rows.length}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">Joined</p><p className="text-2xl font-black" data-testid="invites-used">{used.length}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">Played a match</p><p className="text-2xl font-black">{active.length}</p></div>
      </div>

      <form action={createInvites} className="card flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="count">How many</label><input className="input w-24" id="count" name="count" type="number" min={1} max={20} defaultValue={1} /></div>
        <div className="flex-1"><label className="label" htmlFor="note">Private note (optional, e.g. initials)</label><input className="input" id="note" name="note" maxLength={60} /></div>
        <button className="btn-primary">Make codes</button>
      </form>

      {rows.length === 0 ? (
        <p className="text-muted">No codes yet. Make one per tester, then send each person their own link.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-panel text-xs uppercase text-muted">
              <tr><th className="p-2">Code</th><th className="p-2">Note</th><th className="p-2">Link to send</th><th className="p-2">Joined as</th><th className="p-2">Matches</th><th className="p-2">Disputes</th><th className="p-2">Last match</th><th className="p-2"></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.code} className="border-t border-line" data-testid="invite-row">
                  <td className="p-2 font-mono font-semibold" data-testid="invite-code">{r.code}</td>
                  <td className="p-2 text-muted">{r.note}</td>
                  <td className="p-2 font-mono text-xs">{r.username ? '' : `${origin}/signup?invite=${r.code}`}</td>
                  <td className="p-2">{r.username ? <Link href={`/u/${encodeURIComponent(r.username)}`} className="text-brand">{r.username}</Link> : <span className="text-muted">not yet</span>}{r.used_at && <span className="ml-1 text-xs text-muted">{when(r.used_at)}</span>}</td>
                  <td className="p-2">{r.username ? r.matches : ''}</td>
                  <td className="p-2">{r.username ? r.disputes : ''}</td>
                  <td className="p-2 text-muted">{when(r.last_match_at)}</td>
                  <td className="p-2">
                    {!r.username && (
                      <form action={revokeInvite}>
                        <input type="hidden" name="code" value={r.code} />
                        <button className="text-xs text-muted hover:text-white" aria-label={`Delete code ${r.code}`}>Delete</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
