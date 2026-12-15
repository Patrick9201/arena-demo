import { connection } from 'next/server';
import Link from 'next/link';
import { leaderboard } from '@/lib/queries';
import { ALL_GAMES } from '@/lib/config';

type SP = Promise<Record<string, string | string[] | undefined>>;

function href(p: { by: string; week: boolean; game: string }) {
  const q = new URLSearchParams();
  if (p.by !== 'record') q.set('by', p.by);
  if (p.week) q.set('week', '1');
  if (p.game) q.set('game', p.game);
  const s = q.toString();
  return `/leaderboard${s ? `?${s}` : ''}`;
}

function Tab({ to, on, children }: { to: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={to} aria-current={on ? 'page' : undefined}
      className={`rounded-full px-3 py-1 text-sm font-semibold ${on ? 'bg-brand text-black' : 'border border-line text-muted hover:text-white'}`}>
      {children}
    </Link>
  );
}

export default async function Leaderboard({ searchParams }: { searchParams: SP }) {
  await connection();
  const sp = await searchParams;
  const by = sp.by === 'credits' ? 'credits' : 'record';
  const week = sp.week === '1';
  const game = typeof sp.game === 'string' && ALL_GAMES.includes(sp.game) ? sp.game : '';
  const rows = await leaderboard(50, { by, week, game: game || undefined });
  const cur = { by, week, game };
  return (
    <div>
      <h1 className="mb-4 text-2xl font-black">Leaderboard</h1>
      <nav aria-label="Leaderboard options" className="mb-4 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Tab to={href({ ...cur, by: 'record' })} on={by === 'record'}>Record</Tab>
          <Tab to={href({ ...cur, by: 'credits' })} on={by === 'credits'}>Credits won</Tab>
          <span className="mx-1 w-px bg-line" aria-hidden="true" />
          <Tab to={href({ ...cur, week: false })} on={!week}>All time</Tab>
          <Tab to={href({ ...cur, week: true })} on={week}>This week</Tab>
        </div>
        <form action="/leaderboard" className="flex items-center gap-2">
          {by !== 'record' && <input type="hidden" name="by" value={by} />}
          {week && <input type="hidden" name="week" value="1" />}
          <label htmlFor="game" className="text-sm text-muted">Game</label>
          <select id="game" name="game" defaultValue={game} className="input max-w-xs py-1">
            <option value="">All games</option>
            {ALL_GAMES.map((g) => <option key={g}>{g}</option>)}
          </select>
          <button className="btn-ghost py-1">Show</button>
        </form>
      </nav>
      {by === 'credits' && <p className="mb-3 text-sm text-muted">Credits won from matches, after entries. Only players who share amounts in Settings are listed.</p>}
      {rows.length === 0 && <p className="text-muted">No finished matches here yet. Be the first.</p>}
      <div className="divide-y divide-line rounded-xl border border-line bg-panel" data-testid="leaderboard">
        {rows.map((r, i) => (
          <Link key={r.username} href={`/u/${encodeURIComponent(r.username)}`} className="flex items-center gap-4 px-4 py-3 hover:bg-bg">
            <span className="w-6 text-right font-black text-muted">{i + 1}</span>
            <span className="flex-1 truncate font-semibold">{r.username}</span>
            {by === 'credits' && r.net !== null && (
              <span className={`text-sm font-bold ${r.net >= 0 ? 'text-brand' : 'text-red-300'}`}>{r.net >= 0 ? '+' : ''}{r.net} cr</span>
            )}
            <span className="text-sm"><b className="text-brand">{r.wins}</b>–{r.losses}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
