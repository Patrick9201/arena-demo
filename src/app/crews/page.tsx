import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { myCrews } from '@/lib/crews';
import { createCrew } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';

export default async function Crews({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const me = await currentUser();
  if (!me) redirect('/login');
  const crews = await myCrews(me.id);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-black">Crews</h1>
        <p className="text-sm text-muted">Your friend group&apos;s own leaderboard. Every match played inside the crew counts.</p>
      </div>
      <ErrorBanner error={error} />
      {crews.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel" aria-label="Your crews">
          {crews.map((c) => (
            <li key={c.id}>
              <Link href={`/crews/${c.code}`} className="flex items-center justify-between px-4 py-3 hover:bg-bg">
                <span className="font-semibold">{c.name}</span>
                <span className="text-sm text-muted">{c.members} {c.members === 1 ? 'player' : 'players'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={createCrew} className="card space-y-3">
        <label className="label" htmlFor="name">Start a crew</label>
        <input className="input" id="name" name="name" required minLength={2} maxLength={30} placeholder="e.g. Friday Night Squad" />
        <button className="btn-primary">Create crew</button>
      </form>
    </div>
  );
}
