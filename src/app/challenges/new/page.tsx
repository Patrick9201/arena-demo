import { requireUser } from '@/lib/auth';
import { createChallenge } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import StakePicker from '@/components/StakePicker';
import { opponentSuggestions } from '@/lib/queries';
import { GAMES, MAX_STAKE, MAX_TEAM_SIZE, RAKE_PERCENT } from '@/lib/config';

export default async function NewChallenge({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const to = typeof sp.to === 'string' ? sp.to : '';
  const suggestions = await opponentSuggestions(me.id);
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-black">New challenge</h1>
      <p className="mb-6 text-sm text-muted">Your credits are held until the match is settled or you cancel. You have {me.balance.toLocaleString()} credits.</p>
      <ErrorBanner error={sp.error} />
      <form action={createChallenge} className="space-y-4">
        <div>
          <label className="label" htmlFor="to">Opponent (gamertag)</label>
          <input className="input" id="to" name="to" defaultValue={to} list="opponents" autoComplete="off" placeholder="Leave empty for an open challenge" />
          <datalist id="opponents">{suggestions.map((u) => <option key={u} value={u} />)}</datalist>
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
        <StakePicker max={MAX_STAKE} rake={RAKE_PERCENT} balance={me.balance} maxTeam={MAX_TEAM_SIZE} />
        <div>
          <label className="label" htmlFor="rules">Rules</label>
          <textarea className="input" id="rules" name="rules" rows={3} maxLength={500} placeholder="Optional: map, best of, settings" />
        </div>
        <button className="btn-primary w-full">Lock in entry and create</button>
      </form>
    </div>
  );
}
