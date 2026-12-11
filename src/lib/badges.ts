import 'server-only';
import { sql } from './db';

/** First N accounts ever created get a permanent Founder badge (matches the "Founder 1,000" pre-launch promo). */
export const FOUNDER_LIMIT = 1000;
/** Fair Play shows as a percentage once a player has this many finished matches; before that it reads "New". */
export const FAIR_PLAY_MIN_MATCHES = 3;

export type Trust = {
  id: string;
  username: string;
  wins: number;
  losses: number;
  /** Finished matches where this player's own report matched the final result (or they didn't contest it). */
  clean: number;
  /** Finished matches where this player claimed a result that was overturned. */
  overturned: number;
  founder_no: number | null;
};

/* Fair Play is computed from the reports already stored on each match:
 * a player who reported a winner that turned out not to be the winner had their claim overturned.
 * Conceding ("I lost") never stores a report, so it always counts as clean.
 * Team matches: every player has a row; only captains report, so teammates count as clean. */
export async function trustFor(userIds: string[]) {
  const out = new Map<string, Trust>();
  if (!userIds.length) return out;
  const rows = await sql<Trust[]>`
    with founders as (
      select id, row_number() over (order by created_at, id)::int as n from users order by created_at, id limit ${FOUNDER_LIMIT}
    ),
    mine as (
      -- Every player in a settled match. Only captains report, so a teammate's report is null (clean).
      select mp.user_id as uid, c.winner_id, (mp.team = c.winning_team) as won,
        case when c.creator_id = mp.user_id then c.creator_report
             when c.opponent_id = mp.user_id then c.opponent_report end as my_report
      from match_players mp join challenges c on c.id = mp.challenge_id and c.status = 'settled'
      where mp.user_id = any(${userIds}::uuid[])
    )
    select u.id, u.username,
      count(m.uid) filter (where m.won)::int as wins,
      count(m.uid) filter (where not m.won)::int as losses,
      count(m.uid) filter (where m.my_report is null or m.my_report = m.winner_id)::int as clean,
      count(m.uid) filter (where m.my_report is not null and m.my_report <> m.winner_id)::int as overturned,
      f.n as founder_no
    from users u left join mine m on m.uid = u.id left join founders f on f.id = u.id
    where u.id = any(${userIds}::uuid[])
    group by u.id, u.username, f.n`;
  for (const r of rows) out.set(r.id, r);
  return out;
}

export function fairPlay(t: Trust): number | null {
  const total = t.clean + t.overturned;
  return total >= FAIR_PLAY_MIN_MATCHES ? Math.round((t.clean / total) * 100) : null;
}
