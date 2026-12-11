import Link from 'next/link';
import type { Trust } from '@/lib/badges';
import Badges from '@/components/Badges';

/** Record, Fair Play and badges for each side, so you know who you're playing before you accept. */
export default function KnowYourOpponent({ players }: { players: Trust[] }) {
  if (!players.length) return null;
  return (
    <div className="card grid gap-3 sm:grid-cols-2" data-testid="know-your-opponent">
      {players.map((t) => (
        <div key={t.id} className="flex flex-col items-center gap-1 text-center">
          <Link href={`/u/${encodeURIComponent(t.username)}`} className="text-sm font-semibold hover:text-brand">{t.username}</Link>
          <p className="text-xs text-muted">{t.wins}-{t.losses} record</p>
          <Badges t={t} />
        </div>
      ))}
    </div>
  );
}
