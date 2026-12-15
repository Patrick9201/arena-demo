import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { getProfile, headToHead, history, isFollowing, topRivals } from '@/lib/queries';
import { toggleFollow } from '@/lib/actions';
import { trustFor } from '@/lib/badges';
import Badges from '@/components/Badges';
import XboxBadge from '@/components/XboxBadge';
import { relation } from '@/lib/messages';
import { PROVISIONAL_MATCHES, ratingsFor } from '@/lib/rating';

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  let name: string;
  try {
    name = decodeURIComponent(username);
  } catch {
    notFound(); // malformed percent-encoding, e.g. /u/%E0%A4%A
  }
  const p = await getProfile(name);
  if (!p) notFound();
  const me = await currentUser();
  const isMe = me?.id === p.id;
  const [following, matches, rivals, vsMe, trust, ratings] = await Promise.all([
    me && !isMe ? isFollowing(me.id, p.id) : false,
    history(p.id),
    topRivals(p.id),
    me && !isMe ? headToHead(me.id, p.id) : null,
    trustFor([p.id]),
    ratingsFor(p.id),
  ]);
  const rel = me && !isMe ? await relation(me.id, p.id) : null;
  const t = trust.get(p.id);
  // Private profiles show the record, rivals and history only to the owner and their friends.
  const locked = p.is_private && !isMe && !rel?.friends;
  const showMoney = isMe || p.show_amounts;
  const total = p.wins + p.losses;
  const path = `/u/${encodeURIComponent(p.username)}`;

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black">{p.username}<XboxBadge gamertag={p.xbox_gamertag} username={p.username} /></h1>
            {t && <div className="mt-1"><Badges t={t} /></div>}
            {p.bio && <p className="mt-1 text-sm text-muted">{p.bio}</p>}
            <p className="mt-2 text-sm">
              <Link href={`${path}/followers`} className="hover:text-brand"><b>{p.followers}</b> <span className="text-muted">followers</span></Link>
              {' · '}
              <Link href={`${path}/following`} className="hover:text-brand"><b>{p.following}</b> <span className="text-muted">following</span></Link>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isMe ? (
              <Link href="/settings" className="btn-ghost">Edit profile</Link>
            ) : me ? (
              <>
                <form action={toggleFollow}>
                  <input type="hidden" name="user_id" value={p.id} />
                  <input type="hidden" name="back" value={path} />
                  <button className={following ? 'btn-ghost' : 'btn-primary'}>
                    {following ? (rel?.friends ? 'Friends ✓' : 'Following') : rel?.theyFollow ? 'Add friend back' : 'Follow'}
                  </button>
                </form>
                {rel?.canMessage && <Link href={`/messages/${encodeURIComponent(p.username)}`} className="btn-ghost">Message</Link>}
                <Link href={`/challenges/new?to=${encodeURIComponent(p.username)}`} className="btn-ghost">Challenge</Link>
              </>
            ) : null}
          </div>
        </div>
        {locked ? (
          <p className="mt-6 rounded-lg bg-bg p-4 text-center text-sm" data-testid="private-profile">
            🔒 {p.username}&apos;s profile is private. {me ? 'Add them as a friend to see their record and matches.' : 'Sign in and add them as a friend to see their record.'}
          </p>
        ) : (<>
        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg bg-bg p-3"><p className="text-2xl font-black text-brand">{p.wins}</p><p className="text-xs text-muted">Wins</p></div>
          <div className="rounded-lg bg-bg p-3"><p className="text-2xl font-black">{p.losses}</p><p className="text-xs text-muted">Losses</p></div>
          <div className="rounded-lg bg-bg p-3">
            <p className="text-2xl font-black">{total ? Math.round((p.wins / total) * 100) : 0}%</p>
            <p className="text-xs text-muted">Win rate</p>
          </div>
        </div>
        {showMoney && (
          <p className="mt-3 text-center text-sm text-muted">
            Net from matches: <b className={p.net >= 0 ? 'text-brand' : 'text-red-300'}>{p.net >= 0 ? '+' : ''}{p.net} cr</b>
            {isMe && !p.show_amounts && ' (only you can see this)'}
          </p>
        )}
        {isMe && p.is_private && <p className="mt-2 text-center text-xs text-muted">Private profile: only friends see your record and matches.</p>}
        </>)}
      </div>

      {vsMe && vsMe.total > 0 && (
        <p className="card text-center text-sm" data-testid="vs-me">
          You vs {p.username}: <b className={vsMe.aWins >= vsMe.bWins ? 'text-brand' : 'text-red-300'}>{vsMe.aWins}-{vsMe.bWins}</b>
          {vsMe.aWins < vsMe.bWins && ' · time to run it back'}
        </p>
      )}

      {!locked && ratings.length > 0 && (
        <section data-testid="skill-ratings">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Skill ratings</h2>
          <ul className="flex flex-wrap gap-2">
            {ratings.map((r) => (
              <li key={r.game} className="rounded-full border border-line px-3 py-1 text-sm">
                {r.game} <b className="text-brand">{r.matches < PROVISIONAL_MATCHES ? 'New' : r.rating}</b>
                <span className="text-muted"> · {r.matches} {r.matches === 1 ? 'match' : 'matches'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!locked && rivals.length > 0 && (
        <section data-testid="top-rivals">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Top rivals</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {rivals.map((r) => (
              <div key={r.username} className="card flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/u/${encodeURIComponent(r.username)}`} className="block truncate font-semibold hover:text-brand">{r.username}</Link>
                  <Link href={`/r/${encodeURIComponent(p.username)}/${encodeURIComponent(r.username)}`} className="text-xs text-muted underline underline-offset-4 hover:text-white">{r.wins}-{r.losses} in {r.wins + r.losses} meetings</Link>
                </div>
                {isMe && <Link href={`/challenges/new?to=${encodeURIComponent(r.username)}`} className="btn-ghost shrink-0 px-3 py-1 text-xs">Rematch</Link>}
              </div>
            ))}
          </div>
        </section>
      )}

      {!locked && <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Match history</h2>
        {matches.length === 0 && <p className="text-sm text-muted">No finished matches yet.</p>}
        <div className="space-y-2">
          {matches.map((c) => {
            const opp = c.my_team === 'A' ? c.opponent_name : c.creator_name;
            const won = c.winning_team === c.my_team;
            const label = c.status === 'settled' ? (won ? 'W' : 'L') : c.status === 'disputed' ? '?' : '–';
            return (
              <Link key={c.id} href={`/c/${c.id}`} className="card flex items-center gap-4 hover:border-brand/60">
                <span className={`w-6 text-center text-lg font-black ${label === 'W' ? 'text-brand' : label === 'L' ? 'text-red-300' : 'text-muted'}`}>{label}</span>
                <div className="flex-1">
                  <p className="font-semibold">vs {opp ?? 'nobody'}{c.team_size > 1 ? `'s team (${c.team_size}v${c.team_size})` : ''}</p>
                  <p className="text-xs text-muted">{c.game}{c.mode ? ` · ${c.mode}` : ''} · {new Date(c.settled_at ?? c.created_at).toLocaleDateString()}</p>
                </div>
                {showMoney && c.status === 'settled' && (
                  <span className={`text-sm font-bold ${won ? 'text-brand' : 'text-red-300'}`}>
                    {won ? `+${c.stake * 2 - c.rake - c.stake}` : `-${c.stake}`} cr
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>}
    </div>
  );
}
