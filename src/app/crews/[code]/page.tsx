import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { crewBoard, crewByCode, crewRecent, crewRivals, isMember } from '@/lib/crews';
import { joinCrew, leaveCrew } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import CopyLink from '@/components/CopyLink';

type Props = { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const signed = (n: number) => (n > 0 ? `+${n.toLocaleString()}` : n.toLocaleString());

export default async function CrewPage({ params, searchParams }: Props) {
  const { code } = await params;
  const { error } = await searchParams;
  const crew = await crewByCode(code);
  if (!crew) notFound();
  const me = await currentUser();
  const member = !!me && (await isMember(crew.id, me.id));

  if (!member) {
    return (
      <div className="mx-auto max-w-sm space-y-4 text-center">
        <h1 className="text-2xl font-black">Join {crew.name}</h1>
        <p className="text-sm text-muted">{crew.members} {crew.members === 1 ? 'player' : 'players'}. Crew members see each other&apos;s record and credits from matches played inside the crew.</p>
        <ErrorBanner error={error} />
        {me ? (
          <form action={joinCrew}>
            <input type="hidden" name="code" value={crew.code} />
            <button className="btn-primary w-full">Join crew</button>
          </form>
        ) : (
          <Link href={`/signup?next=${encodeURIComponent(`/crews/${crew.code}`)}`} className="btn-primary w-full">Sign up to join</Link>
        )}
      </div>
    );
  }

  const [board, rivals, recent] = await Promise.all([crewBoard(crew.id), crewRivals(crew.id), crewRecent(crew.id)]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{crew.name}</h1>
          <p className="text-sm text-muted">Matches where every player is in the crew count here.</p>
        </div>
        <CopyLink path={`/crews/${crew.code}`} label="Invite to crew" text={`Join ${crew.name} on Rematchr`} />
      </div>
      <ErrorBanner error={error} />

      <section aria-labelledby="standings">
        <h2 id="standings" className="mb-2 font-bold">Standings</h2>
        <table className="w-full overflow-hidden rounded-xl border border-line bg-panel text-sm">
          <thead className="text-left text-muted">
            <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Player</th><th className="px-3 py-2">W–L</th><th className="px-3 py-2 text-right">Credits</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {board.map((r, i) => (
              <tr key={r.username}>
                <td className="px-3 py-2 font-black text-muted">{i + 1}</td>
                <td className="px-3 py-2"><Link href={`/u/${encodeURIComponent(r.username)}`} className="font-semibold hover:text-brand">{r.username}</Link></td>
                <td className="px-3 py-2"><b className="text-brand">{r.wins}</b>–{r.losses}</td>
                <td className={`px-3 py-2 text-right font-semibold ${r.net > 0 ? 'text-brand' : r.net < 0 ? 'text-red-300' : 'text-muted'}`}>{signed(r.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {rivals.length > 0 && (
        <section aria-labelledby="rivals">
          <h2 id="rivals" className="mb-2 font-bold">Top rivalries</h2>
          <ul className="space-y-2">
            {rivals.map((r) => (
              <li key={`${r.a}-${r.b}`}>
                <Link href={`/r/${encodeURIComponent(r.a)}/${encodeURIComponent(r.b)}`} className="card flex items-center justify-between hover:border-brand">
                  <span className="font-semibold">{r.a} vs {r.b}</span>
                  <span className="font-black">{r.a_wins}–{r.b_wins}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-2 font-bold">Recent crew matches</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">No crew matches yet. Challenge someone in the crew to get on the board.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel text-sm">
            {recent.map((m) => (
              <li key={m.id}>
                <Link href={`/c/${m.id}`} className="flex justify-between gap-3 px-4 py-2 hover:bg-bg">
                  <span>{m.players.join(' vs ')} <span className="text-muted">· {m.game}</span></span>
                  <span className="text-brand">{m.winner ? `${m.winner} won` : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={leaveCrew}>
        <input type="hidden" name="code" value={crew.code} />
        <button className="text-sm text-muted underline underline-offset-2 hover:text-white">Leave crew</button>
      </form>
    </div>
  );
}
