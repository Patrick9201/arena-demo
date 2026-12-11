import { connection } from 'next/server';
import Link from 'next/link';
import { leaderboard } from '@/lib/queries';

export default async function Leaderboard() {
  await connection();
  const rows = await leaderboard();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-black">Leaderboard</h1>
      {rows.length === 0 && <p className="text-muted">No finished matches yet.</p>}
      <div className="divide-y divide-line rounded-xl border border-line bg-panel">
        {rows.map((r, i) => (
          <Link key={r.username} href={`/u/${encodeURIComponent(r.username)}`} className="flex items-center gap-4 px-4 py-3 hover:bg-bg">
            <span className="w-6 text-right font-black text-muted">{i + 1}</span>
            <span className="flex-1 font-semibold">{r.username}</span>
            <span className="text-sm"><b className="text-brand">{r.wins}</b>–{r.losses}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
