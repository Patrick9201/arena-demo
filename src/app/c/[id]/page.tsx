import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { amountsHidden, counterFor, getChallenge, headToHead, proofsFor, rosterFor } from '@/lib/queries';
import Rivalry from '@/components/Rivalry';
import KnowYourOpponent from '@/components/KnowYourOpponent';
import { ratingsIn } from '@/lib/rating';
import { trustFor } from '@/lib/badges';
import { acceptChallenge, cancelChallenge, counterOffer, escalateMatch, reportResult, settleOverdue, uploadProof } from '@/lib/actions';
import TeamVote from '@/components/TeamVote';
import ProofUpload from '@/components/ProofUpload';
import ProofList from '@/components/ProofList';
import ErrorBanner from '@/components/ErrorBanner';
import XboxBadge from '@/components/XboxBadge';
import CopyLink from '@/components/CopyLink';
import QrJoin from '@/components/QrJoin';
import TeamRoster from '@/components/TeamRoster';
import MatchSteps from '@/components/MatchSteps';
import AutoRefresh from '@/components/AutoRefresh';
import DisputeTimeline from '@/components/DisputeTimeline';
import { MAX_STAKE, PROOF_MAX_PER_PLAYER, RAKE_PERCENT, REPORT_DEADLINE_HOURS, STALE_MATCH_HOURS, isStale, matchCode } from '@/lib/config';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Player({ name, tag, xbox = null }: { name: string | null; tag: string; xbox?: string | null }) {
  return (
    <div className="flex-1 text-center">
      <p className="text-xs uppercase tracking-wide text-muted">{tag}</p>
      {name ? (
        <>
          <Link href={`/u/${encodeURIComponent(name)}`} className="mt-1 block text-xl font-black hover:text-brand">{name}</Link>
          {xbox && <XboxBadge gamertag={xbox} username={name} />}
        </>
      ) : (
        <p className="mt-1 text-xl font-black text-muted">Open spot</p>
      )}
    </div>
  );
}

export default async function ChallengePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error } = await searchParams;
  if (/^[0-9a-f-]{36}$/i.test(id)) await settleOverdue(id);
  const c = await getChallenge(id);
  if (!c) notFound();
  const me = await currentUser();

  const team = c.team_size > 1;
  const roster = team ? await rosterFor(c.id) : [];
  const pot = c.stake * c.team_size * 2;
  // Team matches: each winner's share. 1v1: the whole payout.
  const payout = Math.floor((pot - Math.floor((pot * RAKE_PERCENT) / 100)) / c.team_size);
  const isCreator = me?.id === c.creator_id;
  const isOpponent = me?.id === c.opponent_id;
  const isTeammate = team && roster.some((r) => r.user_id === me?.id);
  const isPlayer = isCreator || isOpponent || isTeammate;
  const isCaptain = isCreator || isOpponent;
  const canAccept = !!me && c.status === 'open' && !isCreator && (!c.invited_id || c.invited_id === me.id);
  const myReport = isCreator ? c.creator_report : isOpponent ? c.opponent_report : null;
  const canSeeProof = isPlayer || isAdmin(me);
  const proofs = canSeeProof && c.status !== 'open' ? await proofsFor(c.id) : [];
  const myProofs = proofs.filter((p) => p.user_id === me?.id).length;
  const h2h = c.opponent_id && c.status !== 'cancelled' ? await headToHead(c.creator_id, c.opponent_id) : null;
  const sideIds = [c.creator_id, c.opponent_id ?? c.invited_id].filter((x): x is string => !!x);
  const trust = await trustFor(sideIds);
  const counterNext = c.status === 'cancelled' ? await counterFor(c.id) : null;
  const ratings = c.status === 'open' ? await ratingsIn(c.game, sideIds) : undefined;
  // Respect "Show amounts": outsiders don't see the credits once a match is under way.
  const hideAmounts = !isPlayer && !isAdmin(me) && c.status !== 'open' && (await amountsHidden(c.id));
  const canAddProof = isPlayer && (c.status === 'accepted' || c.status === 'disputed') && myProofs < PROOF_MAX_PER_PLAYER;

  return (
    <div className="space-y-6">
      <ErrorBanner error={error} />
      {(isPlayer || canAccept) && ['open', 'accepted', 'disputed'].includes(c.status) && <AutoRefresh />}
      <div className="card">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>{c.game}{c.mode ? ` · ${c.mode}` : ''}</span>
          <span>
            {hideAmounts
              ? `${team ? `${c.team_size}v${c.team_size} · ` : ''}Amounts hidden`
              : team ? `${c.team_size}v${c.team_size} · each player's entry: ${c.stake} credits · each winner gets ${payout} credits` : `Entry: ${c.stake} credits each · prize: ${payout} credits`}
          </span>
        </div>
        {team ? (
          <TeamRoster
            id={c.id}
            teamSize={c.team_size}
            stake={c.stake}
            status={c.status}
            roster={roster}
            captains={{ A: c.creator_id, B: c.opponent_id }}
            meId={me?.id ?? null}
            canJoinB={!!c.opponent_id || !c.invited_id || c.invited_id === me?.id}
            winningTeam={c.winning_team}
            signupHref={`/signup?ref=${encodeURIComponent(c.creator_name)}&next=${encodeURIComponent(`/c/${c.id}`)}`}
          />
        ) : (
        <div className="mt-6 flex items-center gap-4">
          <Player name={c.creator_name} tag="Challenger" xbox={c.creator_xbox} />
          <span className="text-2xl font-black text-muted">VS</span>
          <Player name={c.opponent_name ?? c.invited_name} xbox={c.opponent_name ? c.opponent_xbox : null} tag={c.opponent_name ? 'Opponent' : c.invited_name ? 'Invited' : 'Opponent'} />
        </div>
        )}
        {c.rules && <p className="mt-6 whitespace-pre-wrap rounded-lg bg-bg p-3 text-sm text-muted">{c.rules}</p>}
      </div>
      {c.status === 'open' && <KnowYourOpponent players={sideIds.map((x) => trust.get(x)).filter((t) => !!t)} game={c.game} ratings={ratings} />}
      <MatchSteps c={c} viewerId={me?.id ?? null} />

      {c.status === 'settled' && (
        <div className="card border-brand/50 text-center">
          <p className="text-sm text-muted">Final</p>
          <p className="mt-1 text-2xl font-black text-brand">
            {team
              ? `Team ${c.winning_team} wins${hideAmounts ? '' : ` · ${payout} cr each`}`
              : `${c.winner_name} wins${hideAmounts ? '' : ` ${payout} cr`}`}
          </p>
        </div>
      )}
      {c.status === 'cancelled' && (counterNext ? (
        <div className="card text-center" data-testid="countered">
          {c.invited_name} sent a counter-offer, so this challenge was cancelled and entries were returned.{' '}
          <Link href={`/c/${counterNext.id}`} className="font-semibold text-brand underline underline-offset-4">See the counter-offer</Link>
        </div>
      ) : <div className="card text-center text-muted">This challenge was cancelled and entries were returned.</div>)}
      {c.counter_of && c.status === 'open' && <p className="card text-center text-sm" data-testid="is-counter">Counter-offer from {c.creator_name}. Accept these terms or let it sit.</p>}
      {c.status === 'disputed' && (
        <div className="card border-amber-400/50 text-center text-amber-200">
          The players reported different winners. An admin will review it. Upload a screenshot of the final scoreboard below.
        </div>
      )}
      {(c.status === 'disputed' || c.decision_note) && (
        <DisputeTimeline
          status={c.status}
          disputedAt={c.disputed_at}
          reviewedAt={c.reviewed_at}
          decisionNote={c.decision_note}
          fallbackStart={c.first_report_at ?? c.accepted_at}
        />
      )}

      {c.status === 'open' && (
        <div className="flex flex-wrap gap-3">
          {canAccept && !team && (
            <form action={acceptChallenge}>
              <input type="hidden" name="id" value={c.id} />
              <button className="btn-primary">Accept · {c.stake} credit entry</button>
            </form>
          )}
          {canAccept && !team && c.invited_id === me?.id && (
            <details className="w-full" data-testid="counter-offer">
              <summary className="btn-ghost inline-flex cursor-pointer list-none">Counter-offer</summary>
              <form action={counterOffer} className="mt-3 space-y-3 rounded-lg bg-bg p-3">
                <input type="hidden" name="id" value={c.id} />
                <p className="text-sm text-muted">Propose your own terms. This challenge is cancelled and {c.creator_name}&apos;s entry is returned; your offer goes to them to accept.</p>
                <div>
                  <label className="label" htmlFor="counter_stake">Entry (credits)</label>
                  <input className="input" id="counter_stake" name="stake" type="number" min={1} max={MAX_STAKE} required defaultValue={c.stake} />
                </div>
                <div>
                  <label className="label" htmlFor="counter_mode">Mode</label>
                  <input className="input" id="counter_mode" name="mode" maxLength={60} defaultValue={c.mode} />
                </div>
                <div>
                  <label className="label" htmlFor="counter_rules">Rules</label>
                  <textarea className="input" id="counter_rules" name="rules" rows={2} maxLength={500} defaultValue={c.rules} />
                </div>
                <button className="btn-primary">Send counter-offer</button>
              </form>
            </details>
          )}
          {!me && !team && <Link href={`/signup?ref=${encodeURIComponent(c.creator_name)}&next=${encodeURIComponent(`/c/${c.id}`)}`} className="btn-primary">Sign up to accept</Link>}
          {isCreator && (
            <>
              <CopyLink path={`/c/${c.id}`} label="Share challenge link" text={`${c.creator_name} challenged you on ${c.game}`} />
              <QrJoin path={`/c/${c.id}`} label={`QR code to join this ${c.game} match`} />
              <form action={cancelChallenge}>
                <input type="hidden" name="id" value={c.id} />
                <button className="btn-danger">Cancel and refund</button>
              </form>
            </>
          )}
        </div>
      )}

      {c.status === 'accepted' && team && isPlayer && (
        <TeamVote id={c.id} roster={roster} teamSize={c.team_size} meId={me!.id} />
      )}
      {c.status === 'accepted' && !team && isCaptain && (
        <div className="card space-y-3">
          {myReport ? (
            <p className="text-sm text-muted">You reported a result. Waiting for your opponent. If they don&apos;t report within {REPORT_DEADLINE_HOURS}h, your result stands.</p>
          ) : (
            <>
              <p className="font-semibold">Match done? Report the result.</p>
              <p className="text-sm text-muted">Credits are locked. If you both agree, the prize is sent instantly. If you lost, say so and it settles right away. If only one of you reports, that result stands after {REPORT_DEADLINE_HOURS}h.</p>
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
      {c.status === 'accepted' && isPlayer && isStale(c.accepted_at) && (
        <div className="card space-y-2" data-testid="stuck-match">
          <p className="font-semibold">Still no result?</p>
          <p className="text-sm text-muted">
            It&apos;s been more than {STALE_MATCH_HOURS} hours. Send the match to an admin. Add a scoreboard screenshot below and they&apos;ll
            pick the winner, or return everyone&apos;s credits if nobody can show who won.
          </p>
          <form action={escalateMatch}>
            <input type="hidden" name="id" value={c.id} />
            <button className="btn-ghost">Send to an admin</button>
          </form>
        </div>
      )}
      {c.status === 'accepted' && !isPlayer && <div className="card text-center text-muted">Match in progress.</div>}
      {h2h && c.opponent_name && (
        <Rivalry
          h={h2h}
          a={{ id: c.creator_id, name: c.creator_name }}
          b={{ id: c.opponent_id!, name: c.opponent_name }}
          challengeId={c.id}
          credits={c.stake}
          canRematch={c.status === 'settled' && isPlayer}
        />
      )}

      {canSeeProof && c.status !== 'open' && (c.status !== 'cancelled' || proofs.length > 0) && (
        <div className="card space-y-3">
          <p className="font-semibold">Proof</p>
          {canAddProof && (
            <p className="text-sm text-muted">
              Snap the final score. For games off a screen (cornhole, pool, darts), put the match code{' '}
              <b className="font-mono text-white" data-testid="match-code">{matchCode(c.id)}</b> in the shot, written on paper or on a phone,
              so it&apos;s clearly from this match. Only players and admins can see proof.
            </p>
          )}
          <ProofList proofs={proofs} />
          {canAddProof && <ProofUpload id={c.id} action={uploadProof} />}
        </div>
      )}
    </div>
  );
}
