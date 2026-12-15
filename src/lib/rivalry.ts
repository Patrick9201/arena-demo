import 'server-only';
import { sql } from './db';

/* Per-pair rivalry page data. Counts matches where the two players were the two sides
 * (captains, when team matches land). */

export type Meeting = { id: string; game: string; mode: string; stake: number; winner_id: string; settled_at: Date };

export async function meetings(a: string, b: string, limit = 50) {
  return sql<Meeting[]>`
    select id, game, mode, stake, winner_id, settled_at from challenges
    where status = 'settled' and ((creator_id = ${a} and opponent_id = ${b}) or (creator_id = ${b} and opponent_id = ${a}))
    order by settled_at desc limit ${limit}`;
}

export async function userByName(name: string) {
  const [u] = await sql<{ id: string; username: string; show_amounts: boolean; is_private: boolean }[]>`select id, username, show_amounts, is_private from users where lower(username) = lower(${name})`;
  return u ?? null;
}

/** Most-played rivalries on the site, for discovery. */
export async function hotRivalries(limit = 10) {
  return sql<{ a: string; b: string; a_wins: number; b_wins: number; total: number; last_at: Date }[]>`
    select ua.username as a, ub.username as b,
      count(*) filter (where c.winner_id = ua.id)::int as a_wins,
      count(*) filter (where c.winner_id = ub.id)::int as b_wins,
      count(*)::int as total, max(c.settled_at) as last_at
    from challenges c
    join users ua on ua.id = least(c.creator_id, c.opponent_id)
    join users ub on ub.id = greatest(c.creator_id, c.opponent_id)
    where c.status = 'settled' and c.opponent_id is not null
      and c.settled_at > now() - interval '30 days'
    group by ua.id, ub.id having count(*) >= 2
    order by count(*) desc, max(c.settled_at) desc limit ${limit}`;
}
