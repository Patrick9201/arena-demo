import Link from 'next/link';
import type { ChallengeRow } from '@/lib/queries';

const STATUS: Record<string, string> = {
  open: 'Open',
  accepted: 'Playing',
  disputed: 'In review',
  settled: 'Final',
  cancelled: 'Cancelled',
};

export default function ChallengeCard({ c, showAmount = true }: { c: ChallengeRow; showAmount?: boolean }) {
  const loser = c.winner_id ? (c.winner_id === c.creator_id ? c.opponent_name : c.creator_name) : null;
  return (
    <Link href={`/c/${c.id}`} className="card block hover:border-brand/60">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{c.game}{c.mode ? ` · ${c.mode}` : ''}</span>
        <span className={c.status === 'open' ? 'text-brand' : c.status === 'disputed' ? 'text-amber-300' : ''}>{STATUS[c.status]}</span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        {c.status === 'settled' ? (
          <p className="font-semibold">
            <span className="text-brand">{c.winner_name}</span> beat {loser}
          </p>
        ) : (
          <p className="font-semibold">
            {c.creator_name} <span className="text-muted">vs</span>{' '}
            {c.opponent_name ?? c.invited_name ?? <span className="text-muted">anyone</span>}
          </p>
        )}
        {showAmount && <span className="rounded-full bg-bg px-3 py-1 text-sm font-bold">{c.stake} cr</span>}
      </div>
    </Link>
  );
}
