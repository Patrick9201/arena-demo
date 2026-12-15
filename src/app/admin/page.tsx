import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { aiVerdictsFor, disputes, proofsForMany, type AiVerdict } from '@/lib/queries';
import ProofList from '@/components/ProofList';
import ErrorBanner from '@/components/ErrorBanner';
import { aiSuggest, resolveDispute, startReview } from '@/lib/actions';
import { AI_ENABLED, DECISION_NOTE_MAX, matchCode } from '@/lib/config';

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
              <form action={resolveDispute} className="space-y-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="block text-sm">
                  <span className="text-muted">Reason players will see (optional)</span>
                  <input name="reason" maxLength={DECISION_NOTE_MAX} className="input mt-1 w-full" placeholder="e.g. Final scoreboard screenshot shows 3-1" />
                </label>
                <div className="flex flex-wrap gap-2">
                  {[{ id: c.creator_id, name: c.creator_name, team: 'A' }, { id: c.opponent_id!, name: c.opponent_name!, team: 'B' }].map((p) => (
                    <button key={p.id} name="winner_id" value={p.id} className="btn-primary">{c.team_size > 1 ? `Team ${p.team} (${p.name}) won` : `${p.name} won`}</button>
                  ))}
                  <button name="void" value="1" className="btn-danger">Void and refund</button>
                </div>
              </form>
              <div className="flex flex-wrap gap-2">
                {!c.reviewed_at && (
                  <form action={startReview}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn-ghost">Mark under review</button>
                  </form>
                )}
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
