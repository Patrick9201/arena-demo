import { connection } from 'next/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isAdmin, requireUser } from '@/lib/auth';
import { openReports } from '@/lib/messages';
import { resolveReport } from '@/lib/social-actions';

export default async function Reports() {
  await connection();
  const me = await requireUser();
  if (!isAdmin(me)) redirect('/');
  const rows = await openReports();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-black">Reported players</h1>
      {rows.length === 0 && <p className="text-muted">No open reports.</p>}
      <ul className="space-y-3" data-testid="reports">
        {rows.map((r) => (
          <li key={r.id} className="card space-y-2">
            <p className="font-semibold">
              <Link href={`/u/${encodeURIComponent(r.reported)}`} className="underline underline-offset-4 hover:text-brand">{r.reported}</Link>
              <span className="text-muted"> reported by </span>
              <Link href={`/u/${encodeURIComponent(r.reporter)}`} className="underline underline-offset-4 hover:text-brand">{r.reporter}</Link>
            </p>
            <p className="text-sm"><b>{r.reason}</b>{r.details && <span className="text-muted"> · {r.details}</span>}</p>
            {r.recent.length > 0 && (
              <ul className="space-y-1 rounded-lg bg-bg p-2 text-xs text-muted" aria-label="Recent messages from the reported player">
                {r.recent.map((m, i) => <li key={i} className="whitespace-pre-wrap break-words">“{m}”</li>)}
              </ul>
            )}
            <form action={resolveReport}>
              <input type="hidden" name="id" value={r.id} />
              <button className="btn-ghost">Mark reviewed</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
