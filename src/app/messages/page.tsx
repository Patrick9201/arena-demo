import { connection } from 'next/server';
import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { conversations, friendRequests, friendsOf, unreadCount } from '@/lib/messages';
import SocialTabs from '@/components/SocialTabs';
import ErrorBanner from '@/components/ErrorBanner';

export default async function Inbox({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const { error } = await searchParams;
  const me = await requireUser();
  const [convos, friends, requests, unread] = await Promise.all([conversations(me.id), friendsOf(me.id), friendRequests(me.id), unreadCount(me.id)]);
  const talked = new Set(convos.map((c) => c.username.toLowerCase()));
  const newChats = friends.filter((f) => !talked.has(f.username.toLowerCase()));

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-3 text-2xl font-black">Messages</h1>
      <SocialTabs active="messages" unread={unread} requests={requests.length} />
      <ErrorBanner error={error} />
      {convos.length === 0 ? (
        <p className="text-sm text-muted">No messages yet. You can message friends (you follow each other) and anyone you&apos;ve matched with.</p>
      ) : (
        <ul className="space-y-2" data-testid="conversations">
          {convos.map((c) => (
            <li key={c.username}>
              <Link href={`/messages/${encodeURIComponent(c.username)}`} className="card flex items-center gap-3 hover:border-brand/60">
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${c.unread ? 'font-black' : 'font-semibold'}`}>{c.username}</p>
                  <p className="truncate text-sm text-muted">{c.from_me ? 'You: ' : ''}{c.body}</p>
                </div>
                {c.unread > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-black" aria-label={`${c.unread} unread`}>{c.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {newChats.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Start a chat with a friend</h2>
          <div className="flex flex-wrap gap-2">
            {newChats.map((f) => <Link key={f.id} href={`/messages/${encodeURIComponent(f.username)}`} className="btn-ghost">{f.username}</Link>)}
          </div>
        </section>
      )}
    </div>
  );
}
