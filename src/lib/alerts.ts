import 'server-only';
import { sql } from './db';

/* What needs the player right now: challenges sent to them, and live matches they still have to report.
 * Team-ready: every player is in match_players. In 1v1 the captain columns hold the reports; in team
 * matches each player's own vote (match_players.report) does. "other" is the other side's captain. */

export type Alert = { id: string; kind: 'invite' | 'report'; other: string; game: string; stake: number; team_size: number };

const pendingReports = (userId: string) => sql`
  from challenges c
  join match_players mp on mp.challenge_id = c.id and mp.user_id = ${userId}
  join users cu on cu.id = c.creator_id join users ou on ou.id = c.opponent_id
  where c.status = 'accepted' and (case
    when c.team_size > 1 then mp.report is null
    when c.creator_id = ${userId} then c.creator_report is null
    else c.opponent_report is null end)`;

export async function alertsFor(userId: string) {
  return sql<Alert[]>`
    select c.id, 'invite' as kind, cu.username as other, c.game, c.stake, c.team_size
    from challenges c join users cu on cu.id = c.creator_id
    where c.status = 'open' and c.invited_id = ${userId} and c.opponent_id is null
    union all
    select c.id, 'report' as kind, case when mp.team = 'A' then ou.username else cu.username end as other, c.game, c.stake, c.team_size
    ${pendingReports(userId)}
    order by kind, id limit 20`;
}

export async function alertCount(userId: string) {
  const [r] = await sql<{ n: number }[]>`
    select (
      (select count(*) from challenges where status = 'open' and invited_id = ${userId} and opponent_id is null) +
      (select count(*) ${pendingReports(userId)})
    )::int as n`;
  return r.n;
}
