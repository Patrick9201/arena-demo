import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { recentResults } from '@/lib/queries';
import ChallengeCard from '@/components/ChallengeCard';
import { APP_NAME, SIGNUP_CREDITS } from '@/lib/config';

/** Intro to the free play-credit demo, linked from the waitlist page. */
export default async function Demo() {
  if (await currentUser()) redirect('/');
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
