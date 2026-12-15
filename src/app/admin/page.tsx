import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { aiVerdictsFor, disputes, proofsForMany, type AiVerdict } from '@/lib/queries';
import ProofList from '@/components/ProofList';
import ErrorBanner from '@/components/ErrorBanner';
import { aiSuggest, resolveDispute } from '@/lib/actions';
import { AI_ENABLED, matchCode } from '@/lib/config';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function AiBox({ v, proofCount }: { v?: AiVerdict; proofCount: number }) {
  if (!v) {
    return <p className="text-sm text-muted">{proofCount ? 'AI has not read the screenshots yet.' : 'AI will read the screenshots once a player uploads one.'}</p>;
  }
  const stale = v.proof_count < proofCount;
  return (
    <div className="rounded-lg border border-sky-400/40 bg-sky-400/5 p-3 text-sm" data-testid="ai-verdict">
      <p className="font-semibold text-sky-200">
        {v.winner_name ? `AI suggests: ${v.winner_name} won` : 'AI could not tell who won'}
        <span className="ml-2 font-normal text-muted">({v.confidence} confidence{v.score ? `, score ${v.score}` : ''})</span>
      </p>
      <p className="mt-1 text-muted">{v.reason}</p>
      <p className="mt-1 text-xs text-muted">
        Read {v.proof_count} screenshot{v.proof_count === 1 ? '' : 's'}{stale ? '. New proof since then, re-check to include it.' : '.'} A suggestion only; you decide.
      </p>
    </div>
  );
}

export default async function Admin({ searchParams }: Props) {
  const { error } = await searchParams;
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const rows = await disputes();
  const ids = rows.map((r) => r.id);
  const [proofs, verdicts] = await Promise.all([proofsForMany(ids), aiVerdictsFor(ids)]);
  return (
    <div>
      <ErrorBanner error={error} />
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Disputes and stuck matches</h1>
        <div className="flex gap-2"><Link href="/admin/invites" className="btn-ghost">Beta invites</Link><Link href="/admin/waitlist" className="btn-ghost">Waitlist</Link></div>
      </div>
      {rows.length === 0 && <p className="text-muted">No disputes. Nice.</p>}
      <div className="space-y-3">
        {rows.map((c) => {
          const ps = proofs.get(c.id) ?? [];
          return (
            <div key={c.id} className="card space-y-3">
              <Link href={`/c/${c.id}`} className="font-semibold hover:text-brand">
                {c.creator_name} vs {c.opponent_name} · {c.game} · {c.stake} cr each
              </Link>
              <p className="text-sm text-muted">
                {c.status === 'accepted' ? 'No result yet, more than a day after the match started. Pick the winner from the proof, or void and refund everyone.' : 'The players reported different winners.'}
              </p>
              <p className="text-xs text-muted">Match code in photos should read <b className="font-mono text-white">{matchCode(c.id)}</b>.</p>
              <ProofList proofs={ps} />
              {AI_ENABLED && <AiBox v={verdicts.get(c.id)} proofCount={ps.length} />}
              <div className="flex flex-wrap gap-2">
                {[{ id: c.creator_id, name: c.creator_name, team: 'A' }, { id: c.opponent_id!, name: c.opponent_name!, team: 'B' }].map((p) => (
                  <form key={p.id} action={resolveDispute}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="winner_id" value={p.id} />
                    <button className="btn-primary">{c.team_size > 1 ? `Team ${p.team} (${p.name}) won` : `${p.name} won`}</button>
                  </form>
                ))}
                <form action={resolveDispute}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="void" value="1" />
                  <button className="btn-danger">Void and refund</button>
                </form>
                {AI_ENABLED && ps.length > 0 && (
                  <form action={aiSuggest}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn-ghost">{verdicts.has(c.id) ? 'Re-check with AI' : 'Ask AI'}</button>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
