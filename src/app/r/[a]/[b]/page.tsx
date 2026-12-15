import type { Metadata } from 'next';
import { connection } from 'next/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { headToHead } from '@/lib/queries';
import { meetings, userByName } from '@/lib/rivalry';
import { trustFor, type Trust } from '@/lib/badges';
import Badges from '@/components/Badges';
import CopyLink from '@/components/CopyLink';
import { APP_NAME } from '@/lib/config';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://arena-demo-dusky.vercel.app';

type Props = { params: Promise<{ a: string; b: string }> };

function Side({ u, wins, lead, t }: { u: { id: string; username: string }; wins: number; lead: boolean; t?: Trust }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1 text-center">
      <Link href={`/u/${encodeURIComponent(u.username)}`} className="max-w-full truncate text-lg font-black underline decoration-line underline-offset-4 hover:text-brand">{u.username}</Link>
      <p className={`text-5xl font-black tabular-nums ${lead ? 'text-brand' : ''}`}>{wins}</p>
      {t && <Badges t={t} />}
    </div>
  );
}

async function load(params: Props['params']) {
  const { a, b } = await params;
  let na: string, nb: string;
  try {
    na = decodeURIComponent(a);
    nb = decodeURIComponent(b);
  } catch {
    return null; // malformed percent-encoding, e.g. /r/%E0%A4%A/x
  }
  const [ua, ub] = await Promise.all([userByName(na), userByName(nb)]);
  if (!ua || !ub || ua.id === ub.id) return null;
  return { ua, ub };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load(params);
  if (!r || r.ua.is_private || r.ub.is_private) return { title: `Rivalry – ${APP_NAME}` };
  const h = await headToHead(r.ua.id, r.ub.id);
  const title = `${r.ua.username} ${h.aWins}-${h.bWins} ${r.ub.username} · ${APP_NAME} rivalry`;
  return { title, openGraph: { title }, twitter: { title } };
}

export default async function RivalryPage({ params }: Props) {
  await connection();
  const r = await load(params);
  if (!r) notFound();
  const { ua, ub } = r;
  const [h, list, trust, me] = await Promise.all([headToHead(ua.id, ub.id), meetings(ua.id, ub.id), trustFor([ua.id, ub.id]), currentUser()]);
  const side = me?.id === ua.id ? ua : me?.id === ub.id ? ub : null;
  // Credit amounts follow each player's "show amounts" setting: visible to the two players, or to everyone only if both share them.
  const showAmounts = !!side || (ua.show_amounts && ub.show_amounts);
  // A private player's rivalries are visible only to the two players.
  if ((ua.is_private || ub.is_private) && !side) {
    return (
      <p className="card text-center text-sm" data-testid="private-profile">
        This rivalry is private. Only {ua.username} and {ub.username} can see it.
      </p>
    );
  }
  const other = side ? (side.id === ua.id ? ub : ua) : null;
  const leader = h.aWins === h.bWins ? null : h.aWins > h.bWins ? ua.username : ub.username;
  const streakName = h.streakName === ua.id ? ua.username : h.streakName === ub.id ? ub.username : null;
  const games = new Map<string, number>();
  for (const m of list) games.set(m.game, (games.get(m.game) ?? 0) + 1);
  const topGame = [...games.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
  const path = `/r/${encodeURIComponent(ua.username)}/${encodeURIComponent(ub.username)}`;
  const shareText = h.total ? `${ua.username} ${h.aWins}-${h.bWins} ${ub.username} on ${APP_NAME}. Run it back?` : `${ua.username} vs ${ub.username} on ${APP_NAME}.`;

  return (
    <div className="space-y-6">
      <section className="card text-center" data-testid="rivalry-page">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rivalry</p>
        <div className="mt-4 flex items-start gap-3">
          <Side u={ua} wins={h.aWins} lead={h.aWins > 0 && h.aWins >= h.bWins} t={trust.get(ua.id)} />
          <span className="pt-10 text-xl font-black text-muted">VS</span>
          <Side u={ub} wins={h.bWins} lead={h.bWins > 0 && h.bWins >= h.aWins} t={trust.get(ub.id)} />
        </div>
        <p className="mt-4 text-sm" data-testid="rivalry-summary">
          {h.total === 0 ? 'No matches yet. Someone has to go first.' : leader ? `${leader} leads ${Math.max(h.aWins, h.bWins)}-${Math.min(h.aWins, h.bWins)}` : `Tied ${h.aWins}-${h.bWins}`}
          {h.total > 0 && ` after ${h.total} ${h.total === 1 ? 'match' : 'matches'}`}
          {topGame && ` · mostly ${topGame}`}
        </p>
        {h.streak >= 2 && streakName && <p className="mt-1 text-sm text-amber-300">{streakName} has won {h.streak} straight</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {side && other && <Link href={`/challenges/new?to=${encodeURIComponent(other.username)}`} className="btn-primary">Run it back vs {other.username}</Link>}
          {!me && <Link href={`/signup?ref=${encodeURIComponent(ua.username)}`} className="btn-primary">Start your own rivalry</Link>}
          <a
            className="btn-ghost"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(`${SITE_URL}${path}?utm_source=x&utm_campaign=rivalry`)}`}
          >
            Post on X
          </a>
          <CopyLink path={path} label="Share rivalry" text={shareText} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Every meeting</h2>
        {list.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet.</p>
        ) : (
          <ol className="space-y-2" data-testid="meetings">
            {list.map((m) => {
              const winner = m.winner_id === ua.id ? ua.username : ub.username;
              return (
                <li key={m.id}>
                  <Link href={`/c/${m.id}`} className="card flex items-center justify-between gap-3 hover:border-brand/60">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold"><span className="text-brand">{winner}</span> won</span>
                      <span className="block text-xs text-muted">{m.game}{m.mode ? ` · ${m.mode}` : ''} · {new Date(m.settled_at).toLocaleDateString()}</span>
                    </span>
                    {showAmounts && <span className="shrink-0 text-sm text-muted">{m.stake} cr</span>}
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
