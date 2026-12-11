import { connection } from 'next/server';
import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { friendRequests, friendsOf, unreadCount } from '@/lib/messages';
import { toggleFollow } from '@/lib/actions';
import SocialTabs from '@/components/SocialTabs';

export default async function Friends() {
  await connection();
  const me = await requireUser();
  const [friends, requests, unread] = await Promise.all([friendsOf(me.id), friendRequests(me.id), unreadCount(me.id)]);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-3 text-2xl font-black">Friends</h1>
      <SocialTabs active="friends" unread={unread} requests={requests.length} />

      {requests.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Friend requests</h2>
          <ul className="space-y-2" data-testid="requests">
            {requests.map((p) => (
              <li key={p.id} className="card flex items-center justify-between gap-3">
                <Link href={`/u/${encodeURIComponent(p.username)}`} className="font-semibold underline decoration-line underline-offset-4 hover:text-brand">{p.username}</Link>
                <form action={toggleFollow}>
                  <input type="hidden" name="user_id" value={p.id} />
                  <input type="hidden" name="back" value="/friends" />
                  <button className="btn-primary" aria-label={`Accept friend request from ${p.username}`}>Accept</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Your friends</h2>
        {friends.length === 0 ? (
          <p className="text-sm text-muted">
            No friends yet. Add people from their profile, or <Link href="/players" className="text-brand underline underline-offset-4">find players</Link> and <Link href="/invite" className="text-brand underline underline-offset-4">invite your squad</Link>.
          </p>
        ) : (
          <ul className="space-y-2" data-testid="friends">
            {friends.map((f) => (
              <li key={f.id} className="card flex items-center justify-between gap-3">
                <Link href={`/u/${encodeURIComponent(f.username)}`} className="font-semibold underline decoration-line underline-offset-4 hover:text-brand">{f.username}</Link>
                <div className="flex gap-2">
                  <Link href={`/messages/${encodeURIComponent(f.username)}`} className="btn-ghost" aria-label={`Message ${f.username}`}>Message</Link>
                  <Link href={`/challenges/new?to=${encodeURIComponent(f.username)}`} className="btn-ghost" aria-label={`Challenge ${f.username}`}>Challenge</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
