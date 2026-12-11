import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { disputes, proofsForMany } from '@/lib/queries';
import ProofList from '@/components/ProofList';
import { resolveDispute } from '@/lib/actions';

export default async function Admin() {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const rows = await disputes();
  const proofs = await proofsForMany(rows.map((r) => r.id));
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Disputes</h1>
        <Link href="/admin/waitlist" className="btn-ghost">Waitlist</Link>
      </div>
      {rows.length === 0 && <p className="text-muted">No disputes. Nice.</p>}
      <div className="space-y-3">
        {rows.map((c) => (
          <div key={c.id} className="card space-y-3">
            <Link href={`/c/${c.id}`} className="font-semibold hover:text-brand">
              {c.creator_name} vs {c.opponent_name} · {c.game} · {c.stake} cr each
            </Link>
            <p className="text-sm text-muted">Both players claimed the win.</p>
            <ProofList proofs={proofs.get(c.id) ?? []} />
            <div className="flex flex-wrap gap-2">
              {[{ id: c.creator_id, name: c.creator_name }, { id: c.opponent_id!, name: c.opponent_name! }].map((p) => (
                <form key={p.id} action={resolveDispute}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="winner_id" value={p.id} />
                  <button className="btn-primary">{p.name} won</button>
                </form>
              ))}
              <form action={resolveDispute}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="void" value="1" />
                <button className="btn-danger">Void and refund</button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
