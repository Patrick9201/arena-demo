import { connection } from 'next/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { getProfile } from '@/lib/queries';
import { nowPlaying, queueFor, recentFor } from '@/lib/queue';
import { trustFor } from '@/lib/badges';
import { acceptChallenge } from '@/lib/actions';
import Badges from '@/components/Badges';
import ChallengeCard from '@/components/ChallengeCard';
import CopyLink from '@/components/CopyLink';
import AutoRefresh from '@/components/AutoRefresh';
import { APP_NAME } from '@/lib/config';

export default async function QueuePage({ params }: { params: Promise<{ username: string }> }) {
  await connection();
  const { username } = await params;
  const p = await getProfile(decodeURIComponent(username));
  if (!p) notFound();
  const me = await currentUser();
  const isMe = me?.id === p.id;
  const [queue, live, recent] = await Promise.all([queueFor(p.id), nowPlaying(p.id), recentFor(p.id)]);
  const trust = await trustFor([p.id, ...queue.map((c) => c.creator_id)]);
  const t = trust.get(p.id);
  const mine = me ? queue.findIndex((c) => c.creator_id === me.id) : -1;
  const path = `/q/${encodeURIComponent(p.username)}`;
  const joinHref = me ? `/challenges/new?to=${encodeURIComponent(p.username)}` : `/signup?ref=${encodeURIComponent(p.username)}`;

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={15} />
      <section className="card text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Challenge queue</p>
        <h1 className="mt-1 text-3xl font-black">
          <Link href={`/u/${encodeURIComponent(p.username)}`} className="underline decoration-line underline-offset-4 hover:text-brand">{p.username}</Link>
        </h1>
        <p className="mt-1 text-sm text-muted">{p.wins}-{p.losses} record · {queue.length} in line</p>
        {t && <div className="mt-2"><Badges t={t} /></div>}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {isMe ? (
            <CopyLink path={path} label="Copy queue link" text={`Think you can beat me? Get in my ${APP_NAME} queue:`} />
          ) : mine >= 0 ? (
            <p className="rounded-lg bg-bg px-4 py-2 text-sm" data-testid="my-spot">You&apos;re <b className="text-brand">#{mine + 1}</b> in line</p>
          ) : (
            <Link href={joinHref} className="btn-primary">{me ? `Challenge ${p.username}` : 'Sign up to get in line'}</Link>
          )}
          {!isMe && <CopyLink path={path} label="Share" text={`Get in ${p.username}'s ${APP_NAME} queue:`} />}
        </div>
        {isMe && (
          <p className="mt-3 text-xs text-muted">Put this link in your stream description or a chat command. Viewers who challenge you show up here in order.</p>
        )}
      </section>

      {live.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Now playing</h2>
          <div className="space-y-2" data-testid="now-playing">{live.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Up next</h2>
        {queue.length === 0 ? (
          <p className="text-sm text-muted">Nobody in line yet. {isMe ? 'Share your link to fill it.' : 'Be first.'}</p>
        ) : (
          <ol className="space-y-2" data-testid="queue">
            {queue.map((c, i) => {
              const ct = trust.get(c.creator_id);
              return (
                <li key={c.id} className="card flex items-center gap-3">
                  <span className="w-8 shrink-0 text-center text-lg font-black text-muted">#{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      <Link href={`/u/${encodeURIComponent(c.creator_name)}`} className="underline decoration-line underline-offset-4 hover:text-brand">{c.creator_name}</Link>
                    </p>
                    <p className="text-xs text-muted">
                      {c.game}{c.mode ? ` · ${c.mode}` : ''} · {c.stake} cr{ct ? ` · ${ct.wins}-${ct.losses}` : ''}
                    </p>
                  </div>
                  {isMe ? (
                    <form action={acceptChallenge}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className={i === 0 ? 'btn-primary' : 'btn-ghost'}>Play</button>
                    </form>
                  ) : (
                    <Link href={`/c/${c.id}`} className="btn-ghost shrink-0 px-3 py-1 text-xs" aria-label={`View challenge from ${c.creator_name}`}>View</Link>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Recent results</h2>
          <div className="space-y-2">{recent.map((c) => <ChallengeCard key={c.id} c={c} showAmount={false} />)}</div>
        </section>
      )}
    </div>
  );
}
