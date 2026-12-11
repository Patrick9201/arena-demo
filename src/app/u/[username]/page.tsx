import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { getProfile, history, isFollowing } from '@/lib/queries';
import { toggleFollow } from '@/lib/actions';
import XboxBadge from '@/components/XboxBadge';

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const p = await getProfile(decodeURIComponent(username));
  if (!p) notFound();
  const me = await currentUser();
  const isMe = me?.id === p.id;
  const [following, matches] = await Promise.all([me && !isMe ? isFollowing(me.id, p.id) : false, history(p.id)]);
  const showMoney = isMe || p.show_amounts;
  const total = p.wins + p.losses;
  const path = `/u/${encodeURIComponent(p.username)}`;

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black">{p.username}<XboxBadge gamertag={p.xbox_gamertag} username={p.username} /></h1>
            {p.bio && <p className="mt-1 text-sm text-muted">{p.bio}</p>}
            <p className="mt-2 text-sm">
              <Link href={`${path}/followers`} className="hover:text-brand"><b>{p.followers}</b> <span className="text-muted">followers</span></Link>
              {' · '}
              <Link href={`${path}/following`} className="hover:text-brand"><b>{p.following}</b> <span className="text-muted">following</span></Link>
            </p>
          </div>
          <div className="flex gap-2">
            {isMe ? (
              <Link href="/settings" className="btn-ghost">Edit profile</Link>
            ) : me ? (
              <>
                <form action={toggleFollow}>
                  <input type="hidden" name="user_id" value={p.id} />
                  <input type="hidden" name="back" value={path} />
                  <button className={following ? 'btn-ghost' : 'btn-primary'}>{following ? 'Following' : 'Follow'}</button>
                </form>
                <Link href={`/challenges/new?to=${encodeURIComponent(p.username)}`} className="btn-ghost">Challenge</Link>
              </>
            ) : null}
          </div>
        </div>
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
      </div>

      <section>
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
      </section>
    </div>
  );
}
