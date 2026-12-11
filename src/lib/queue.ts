import 'server-only';
import { sql } from './db';
import type { ChallengeRow } from './queries';

/* Challenge queue: the open challenges sent to one player, oldest first, so a streamer can
 * play viewers in order. Reads only the captain columns (creator/opponent/invited), which stay
 * in place when team matches land. */

const base = () => sql`
  select c.*, cu.username as creator_name, ou.username as opponent_name,
         iu.username as invited_name, wu.username as winner_name,
         (select count(*)::int from match_players mp where mp.challenge_id = c.id) as player_count
  from challenges c
  join users cu on cu.id = c.creator_id
  left join users ou on ou.id = c.opponent_id
  left join users iu on iu.id = c.invited_id
  left join users wu on wu.id = c.winner_id`;

export async function queueFor(userId: string, limit = 50) {
  return sql<ChallengeRow[]>`${base()}
    where c.status = 'open' and c.invited_id = ${userId}
    order by c.created_at asc limit ${limit}`;
}

export async function nowPlaying(userId: string) {
  return sql<ChallengeRow[]>`${base()}
    where c.status in ('accepted','disputed') and (c.creator_id = ${userId} or c.opponent_id = ${userId})
    order by c.accepted_at desc nulls last limit 5`;
}

export async function recentFor(userId: string, limit = 5) {
  return sql<ChallengeRow[]>`${base()}
    where c.status = 'settled' and (c.creator_id = ${userId} or c.opponent_id = ${userId})
    order by c.settled_at desc limit ${limit}`;
}
