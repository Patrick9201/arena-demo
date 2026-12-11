import { connection } from 'next/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { markRead, MESSAGE_MAX, relation, REPORT_REASONS, thread } from '@/lib/messages';
import { reportPlayer, sendMessage, toggleBlock } from '@/lib/social-actions';
import { toggleFollow } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import AutoRefresh from '@/components/AutoRefresh';

export default async function Conversation({ params, searchParams }: {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { username } = await params;
  const { error, reported } = await searchParams;
  const me = await requireUser();
  const [u] = await sql<{ id: string; username: string }[]>`select id, username from users where lower(username) = lower(${decodeURIComponent(username)})`;
  if (!u || u.id === me.id) notFound();
  const [r, msgs] = await Promise.all([relation(me.id, u.id), thread(me.id, u.id)]);
  await markRead(me.id, u.id);
  const path = `/messages/${encodeURIComponent(u.username)}`;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <AutoRefresh seconds={10} />
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link href="/messages" className="text-sm text-muted underline underline-offset-4 hover:text-white">All messages</Link>
          <h1 className="text-2xl font-black">
            <Link href={`/u/${encodeURIComponent(u.username)}`} className="hover:text-brand">{u.username}</Link>
          </h1>
          <p className="text-xs text-muted">{r.friends ? 'Friends' : r.played ? 'Past opponent' : r.theyFollow ? 'Follows you' : 'Not connected'}</p>
        </div>
        <form action={toggleBlock}>
          <input type="hidden" name="to" value={u.username} />
          <button className="btn-ghost text-xs">{r.iBlocked ? 'Unblock' : 'Block'}</button>
        </form>
      </div>
      <ErrorBanner error={error} />
      {reported && <p className="rounded-lg border border-brand/50 bg-brand/10 p-3 text-sm" role="status">Thanks. An admin will review your report. You can also block this player.</p>}

      <ol className="flex flex-col gap-2" data-testid="thread" aria-label={`Messages with ${u.username}`}>
        {msgs.length === 0 && <li className="text-center text-sm text-muted">No messages yet. Say what&apos;s up, set a time, or call them out.</li>}
        {msgs.map((m) => (
          <li key={m.id} className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${m.from_me ? 'self-end bg-brand text-black' : 'self-start bg-panel'}`}>
            <span className="sr-only">{m.from_me ? 'You: ' : `${u.username}: `}</span>{m.body}
          </li>
        ))}
      </ol>

      {r.canMessage ? (
        <form action={sendMessage} className="flex items-end gap-2">
          <input type="hidden" name="to" value={u.username} />
          <div className="flex-1">
            <label htmlFor="body" className="sr-only">Message</label>
            <textarea id="body" name="body" required maxLength={MESSAGE_MAX} rows={2} className="input" placeholder={`Message ${u.username}`} />
          </div>
          <button className="btn-primary">Send</button>
        </form>
      ) : r.iBlocked || r.blockedMe ? (
        <p className="card text-center text-sm text-muted">You can&apos;t message this player.</p>
      ) : (
        <div className="card space-y-2 text-center text-sm">
          <p className="text-muted">You can message friends (you follow each other) and players you&apos;ve matched with.</p>
          {!r.iFollow && (
            <form action={toggleFollow}>
              <input type="hidden" name="user_id" value={u.id} />
              <input type="hidden" name="back" value={path} />
              <button className="btn-primary">{r.theyFollow ? 'Add friend back' : 'Add friend'}</button>
            </form>
          )}
          {r.iFollow && !r.theyFollow && <p className="text-muted">Friend request sent. You can chat once {u.username} adds you back.</p>}
        </div>
      )}
      {msgs.some((m) => !m.from_me) && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted underline underline-offset-4">Report {u.username}</summary>
          <form action={reportPlayer} className="card mt-2 space-y-3">
            <input type="hidden" name="to" value={u.username} />
            <div>
              <label htmlFor="reason" className="label">Reason</label>
              <select id="reason" name="reason" required defaultValue="" className="input">
                <option value="" disabled>Pick one</option>
                {REPORT_REASONS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="details" className="label">Details (optional)</label>
              <textarea id="details" name="details" rows={2} maxLength={500} className="input" />
            </div>
            <button className="btn-danger">Send report</button>
          </form>
        </details>
      )}
    </div>
  );
}
