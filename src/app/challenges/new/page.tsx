import { requireUser } from '@/lib/auth';
import { createChallenge } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import { GAMES, MAX_STAKE, MAX_TEAM_SIZE, RAKE_PERCENT } from '@/lib/config';

export default async function NewChallenge({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const to = typeof sp.to === 'string' ? sp.to : '';
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-black">New challenge</h1>
      <p className="mb-6 text-sm text-muted">Your stake is locked until the match is settled or you cancel. You have {me.balance.toLocaleString()} credits.</p>
      <ErrorBanner error={sp.error} />
      <form action={createChallenge} className="space-y-4">
        <div>
          <label className="label" htmlFor="to">Opponent (gamertag)</label>
          <input className="input" id="to" name="to" defaultValue={to} placeholder="Leave empty for an open challenge" />
        </div>
        <div>
          <label className="label" htmlFor="team_size">Match size</label>
          <select className="input" id="team_size" name="team_size" defaultValue="1">
            {Array.from({ length: MAX_TEAM_SIZE }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n === 1 ? '1v1' : `${n}v${n} team match`}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">Team match: every player locks the same stake, and the winning team splits the losing team&apos;s credits. In a team match the opponent you name captains the other team.</p>
        </div>
        <div>
          <label className="label" htmlFor="game">Game</label>
          <select className="input" id="game" name="game" required defaultValue="">
            <option value="" disabled>Pick a game</option>
            {GAMES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="mode">Mode</label>
          <input className="input" id="mode" name="mode" placeholder="e.g. Search and Destroy, Gunfight, Ranked" maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="stake">Stake (credits per player)</label>
          <input className="input" id="stake" name="stake" type="number" min={1} max={MAX_STAKE} defaultValue={50} required />
          <p className="mt-1 text-xs text-muted">Winners take the pot minus a {RAKE_PERCENT}% platform fee.</p>
        </div>
        <div>
          <label className="label" htmlFor="rules">Rules</label>
          <textarea className="input" id="rules" name="rules" rows={3} maxLength={500} placeholder="Map, best of, settings, how to report…" />
        </div>
        <button className="btn-primary w-full">Lock stake and create</button>
      </form>
    </div>
  );
}
