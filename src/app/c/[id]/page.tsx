import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { getChallenge } from '@/lib/queries';
import { acceptChallenge, cancelChallenge, reportResult } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import CopyLink from '@/components/CopyLink';
import { RAKE_PERCENT } from '@/lib/config';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Player({ name, tag }: { name: string | null; tag: string }) {
  return (
    <div className="flex-1 text-center">
      <p className="text-xs uppercase tracking-wide text-muted">{tag}</p>
      {name ? (
        <Link href={`/u/${encodeURIComponent(name)}`} className="mt-1 block text-xl font-black hover:text-brand">{name}</Link>
      ) : (
        <p className="mt-1 text-xl font-black text-muted">Open spot</p>
      )}
    </div>
  );
}

export default async function ChallengePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error } = await searchParams;
  const c = await getChallenge(id);
  if (!c) notFound();
  const me = await currentUser();

  const pot = c.stake * 2;
  const payout = pot - Math.floor((pot * RAKE_PERCENT) / 100);
  const isCreator = me?.id === c.creator_id;
  const isOpponent = me?.id === c.opponent_id;
  const isPlayer = isCreator || isOpponent;
  const canAccept = !!me && c.status === 'open' && !isCreator && (!c.invited_id || c.invited_id === me.id);
  const myReport = isCreator ? c.creator_report : isOpponent ? c.opponent_report : null;

  return (
    <div className="space-y-6">
      <ErrorBanner error={error} />
      <div className="card">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>{c.game}{c.mode ? ` · ${c.mode}` : ''}</span>
          <span>Stake {c.stake} cr each · winner gets {payout} cr</span>
        </div>
        <div className="mt-6 flex items-center gap-4">
          <Player name={c.creator_name} tag="Challenger" />
          <span className="text-2xl font-black text-muted">VS</span>
          <Player name={c.opponent_name ?? c.invited_name} tag={c.opponent_name ? 'Opponent' : c.invited_name ? 'Invited' : 'Opponent'} />
        </div>
        {c.rules && <p className="mt-6 whitespace-pre-wrap rounded-lg bg-bg p-3 text-sm text-muted">{c.rules}</p>}
      </div>

      {c.status === 'settled' && (
        <div className="card border-brand/50 text-center">
          <p className="text-sm text-muted">Final</p>
          <p className="mt-1 text-2xl font-black text-brand">{c.winner_name} wins {payout} cr</p>
        </div>
      )}
      {c.status === 'cancelled' && <div className="card text-center text-muted">This challenge was cancelled and stakes were returned.</div>}
      {c.status === 'disputed' && (
        <div className="card border-amber-400/50 text-center text-amber-200">
          The players reported different winners. An admin will review it; send your clip or screenshot to the admin.
        </div>
      )}

      {c.status === 'open' && (
        <div className="flex flex-wrap gap-3">
          {canAccept && (
            <form action={acceptChallenge}>
              <input type="hidden" name="id" value={c.id} />
              <button className="btn-primary">Accept and lock {c.stake} cr</button>
            </form>
          )}
          {!me && <Link href={`/signup?ref=${encodeURIComponent(c.creator_name)}`} className="btn-primary">Sign up to accept</Link>}
          {isCreator && (
            <>
              <CopyLink path={`/c/${c.id}`} label="Share challenge link" text={`${c.creator_name} challenged you on ${c.game}`} />
              <form action={cancelChallenge}>
                <input type="hidden" name="id" value={c.id} />
                <button className="btn-danger">Cancel and refund</button>
              </form>
            </>
          )}
        </div>
      )}

      {c.status === 'accepted' && isPlayer && (
        <div className="card space-y-3">
          {myReport ? (
            <p className="text-sm text-muted">You reported a result. Waiting for your opponent to report.</p>
          ) : (
            <>
              <p className="font-semibold">Match done? Report the result.</p>
              <p className="text-sm text-muted">If you both agree, the pot pays out instantly. If you lost, say so and it settles right away.</p>
              <div className="flex gap-3">
                <form action={reportResult}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="outcome" value="won" />
                  <button className="btn-primary">I won</button>
                </form>
                <form action={reportResult}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="outcome" value="lost" />
                  <button className="btn-ghost">I lost</button>
                </form>
              </div>
            </>
          )}
        </div>
      )}
      {c.status === 'accepted' && !isPlayer && <div className="card text-center text-muted">Match in progress.</div>}
    </div>
  );
}
