import Link from 'next/link';
import type { Trust } from '@/lib/badges';
import Badges from '@/components/Badges';
import { ratingLabel, type Rating } from '@/lib/rating';

/** Record, Fair Play and badges for each side, so you know who you're playing before you accept. */
export default function KnowYourOpponent({ players, game, ratings }: { players: Trust[]; game?: string; ratings?: Map<string, Rating> }) {
  if (!players.length) return null;
  return (
    <div className="card grid gap-3 sm:grid-cols-2" data-testid="know-your-opponent">
      {players.map((t) => (
        <div key={t.id} className="flex flex-col items-center gap-1 text-center">
          <Link href={`/u/${encodeURIComponent(t.username)}`} className="text-sm font-semibold hover:text-brand">{t.username}</Link>
          <p className="text-xs text-muted">{t.wins}-{t.losses} record</p>
          {game && ratings?.get(t.id) && <p className="text-xs" data-testid="skill-rating">{game} rating <b>{ratingLabel(ratings.get(t.id)!)}</b></p>}
          <Badges t={t} />
        </div>
      ))}
    </div>
  );
}
