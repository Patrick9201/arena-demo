import Link from 'next/link';
import type { HeadToHead } from '@/lib/queries';
import { rematch } from '@/lib/actions';
import CopyLink from '@/components/CopyLink';
import { APP_NAME, MAX_STAKE } from '@/lib/config';

type Props = {
  h: HeadToHead;
  a: { id: string; name: string };
  b: { id: string; name: string };
  challengeId: string;
  credits: number;
  canRematch: boolean;
};

/** Head-to-head series between the two sides of a match, with one-tap rematch buttons. */
export default function Rivalry({ h, a, b, challengeId, credits, canRematch }: Props) {
  const leader = h.aWins === h.bWins ? null : h.aWins > h.bWins ? a.name : b.name;
  const streakName = h.streakName === a.id ? a.name : h.streakName === b.id ? b.name : null;
  const summary = h.total === 0
    ? 'First meeting. This one starts the rivalry.'
    : leader
      ? `${leader} leads the series ${Math.max(h.aWins, h.bWins)}-${Math.min(h.aWins, h.bWins)}.`
      : `Series tied ${h.aWins}-${h.bWins}.`;
  const shareText = h.total
    ? `${a.name} ${h.aWins}-${h.bWins} ${b.name} on ${APP_NAME}. Run it back?`
    : `${a.name} vs ${b.name} on ${APP_NAME}.`;
  const double = Math.min(MAX_STAKE, credits * 2);

  return (
    <section className="card space-y-3" data-testid="rivalry">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rivalry</p>
        {h.streak >= 2 && streakName && <p className="text-xs text-amber-300">{streakName} has won {h.streak} straight</p>}
      </div>
      <div className="flex items-center justify-center gap-4 text-center">
        <Link href={`/u/${encodeURIComponent(a.name)}`} className="flex-1 truncate font-semibold hover:text-brand">{a.name}</Link>
        <p className="text-3xl font-black tabular-nums" data-testid="series-score">
          <span className={h.aWins > h.bWins ? 'text-brand' : ''}>{h.aWins}</span>
          <span className="px-2 text-muted">-</span>
          <span className={h.bWins > h.aWins ? 'text-brand' : ''}>{h.bWins}</span>
        </p>
        <Link href={`/u/${encodeURIComponent(b.name)}`} className="flex-1 truncate font-semibold hover:text-brand">{b.name}</Link>
      </div>
      <p className="text-center text-sm text-muted">{summary}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {canRematch && (
          <>
            <form action={rematch}>
              <input type="hidden" name="id" value={challengeId} />
              <button className="btn-primary">Run it back · {credits} cr</button>
            </form>
            {double > credits && (
              <form action={rematch}>
                <input type="hidden" name="id" value={challengeId} />
                <input type="hidden" name="double" value="1" />
                <button className="btn-ghost">Double the credits · {double} cr</button>
              </form>
            )}
          </>
        )}
        {h.total > 0 && (
          <>
            <Link href={`/r/${encodeURIComponent(a.name)}/${encodeURIComponent(b.name)}`} className="btn-ghost">Full rivalry</Link>
            <CopyLink path={`/r/${encodeURIComponent(a.name)}/${encodeURIComponent(b.name)}`} label="Share rivalry" text={shareText} />
          </>
        )}
      </div>
    </section>
  );
}
