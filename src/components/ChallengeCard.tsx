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
        <span>
          {c.team_size > 1 && <b className="mr-1 text-white">{c.team_size}v{c.team_size}</b>}
          {c.game}{c.mode ? ` · ${c.mode}` : ''}
        </span>
        <span className={c.status === 'open' ? 'text-brand' : c.status === 'disputed' ? 'text-amber-300' : ''}>{STATUS[c.status]}</span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        {c.status === 'settled' ? (
          <p className="font-semibold">
            <span className="text-brand">{c.winner_name}</span>{c.team_size > 1 ? "'s team" : ''} beat {loser}{c.team_size > 1 ? "'s team" : ''}
          </p>
        ) : (
          <p className="font-semibold">
            {c.creator_name} <span className="text-muted">vs</span>{' '}
            {c.opponent_name ?? c.invited_name ?? <span className="text-muted">anyone</span>}
            {c.team_size > 1 && c.status === 'open' && (
              <span className="ml-2 text-xs text-muted">{c.team_size * 2 - c.player_count} spots left</span>
            )}
          </p>
        )}
        {showAmount && <span className="rounded-full bg-bg px-3 py-1 text-sm font-bold">{c.stake} cr{c.team_size > 1 ? ' each' : ''}</span>}
      </div>
    </Link>
  );
}
