import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { settleOverdue } from '@/lib/actions';
import { feed, isNewPlayer, myActive, openChallenges } from '@/lib/queries';
import GetStarted from '@/components/GetStarted';
import NeedsYou from '@/components/NeedsYou';
import { alertsFor } from '@/lib/alerts';
import ChallengeCard from '@/components/ChallengeCard';
import ErrorBanner from '@/components/ErrorBanner';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const me = await currentUser();

  // New visitors see the waitlist page. The play-credit demo intro lives at /demo.
  if (!me) redirect('/waitlist');
  await settleOverdue();

  const [active, open, results, fresh, alerts] = await Promise.all([myActive(me.id), openChallenges(me.id, 10), feed(me.id, 20), isNewPlayer(me.id), alertsFor(me.id)]);
  const openOthers = open.filter((c) => c.creator_id !== me.id);

  return (
    <div className="space-y-8">
      <ErrorBanner error={error} />
      <NeedsYou alerts={alerts} />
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
