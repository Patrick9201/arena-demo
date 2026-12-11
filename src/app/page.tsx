import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { feed, isNewPlayer, myActive, openChallenges, recentResults } from '@/lib/queries';
import GetStarted from '@/components/GetStarted';
import ChallengeCard from '@/components/ChallengeCard';
import ErrorBanner from '@/components/ErrorBanner';
import { APP_NAME, SIGNUP_CREDITS } from '@/lib/config';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const me = await currentUser();

  if (!me) {
    const results = await recentResults(5);
    return (
      <div className="space-y-10">
        <section className="pt-8 text-center">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Settle it on the sticks.</h1>
          <p className="mx-auto mt-4 max-w-xl text-muted">
            Challenge your friends to Call of Duty, Halo, FC, 2K and more. Put play credits on it, play the match,
            report the result, and build a record everyone can see.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/signup" className="btn-primary">Get {SIGNUP_CREDITS.toLocaleString()} free credits</Link>
            <Link href="/login" className="btn-ghost">Log in</Link>
          </div>
        </section>
        <Link href="/waitlist" className="card block text-center hover:border-brand">
          <span className="font-semibold">The full launch is coming.</span>{' '}
          <span className="text-brand">Join the waitlist for early access →</span>
        </Link>
        <section className="grid gap-3 sm:grid-cols-3">
          {[
            ['1. Challenge', 'Pick a game, choose the credits, send it to a friend or post it open.'],
            ['2. Play', 'Both sides\' credits are held until the match is settled. Play it on your console.'],
            ['3. Settle up', 'Both report the result. Winner gets the credits and the bragging rights.'],
          ].map(([t, d]) => (
            <div key={t} className="card"><p className="font-bold">{t}</p><p className="mt-1 text-sm text-muted">{d}</p></div>
          ))}
        </section>
        {results.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Latest results on {APP_NAME}</h2>
            <div className="space-y-2">{results.map((c) => <ChallengeCard key={c.id} c={c} showAmount={false} />)}</div>
          </section>
        )}
      </div>
    );
  }

  const [active, open, results, fresh] = await Promise.all([myActive(me.id), openChallenges(me.id, 10), feed(me.id, 20), isNewPlayer(me.id)]);
  const openOthers = open.filter((c) => c.creator_id !== me.id);

  return (
    <div className="space-y-8">
      <ErrorBanner error={error} />
      {fresh && <GetStarted hasOpen={openOthers.length > 0} />}
      <div className="flex flex-wrap gap-3">
        <Link href="/challenges/new" className="btn-primary">+ New challenge</Link>
        <Link href="/invite" className="btn-ghost">Invite friends</Link>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Your matches</h2>
        {active.length ? (
          <div className="space-y-2">{active.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        ) : (
          <p className="text-sm text-muted">No active matches. Create a challenge or accept one below.</p>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Open challenges</h2>
          <Link href="/challenges" className="text-xs text-brand">See all</Link>
        </div>
        {openOthers.length ? (
          <div className="space-y-2">{openOthers.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        ) : (
          <p className="text-sm text-muted">Nothing open right now. Post one and send the link to your squad.</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Feed</h2>
        {results.length ? (
          <div className="space-y-2">{results.map((c) => <ChallengeCard key={c.id} c={c} showAmount={false} />)}</div>
        ) : (
          <p className="text-sm text-muted">Follow players to see their results here.</p>
        )}
      </section>
    </div>
  );
}
