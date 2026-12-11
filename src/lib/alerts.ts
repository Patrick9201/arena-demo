import 'server-only';
import { sql } from './db';

/* What needs the player right now, newest first:
 *  invite  – a challenge sent to them that they haven't answered
 *  report  – a live match they still have to report
 *  confirm – the other side already reported; they confirm or dispute
 *  dispute – a disputed match waiting on proof and an admin
 * Team-ready: every player is in match_players. In 1v1 the captain columns hold the reports (the
 * winner's id); in team matches each player's own vote (match_players.report = winning team) does.
 * "other" is the other side's captain; "claim" is what the other side said about themselves. */

export type Alert = {
  id: string;
  kind: 'invite' | 'report' | 'confirm' | 'dispute';
  other: string;
  game: string;
  stake: number;
  team_size: number;
  claim: 'won' | 'lost' | null;
  at: Date;
};

export async function alertsFor(userId: string) {
  return sql<Alert[]>`
    select c.id, 'invite' as kind, cu.username as other, c.game, c.stake, c.team_size, null as claim, c.created_at as at
    from challenges c join users cu on cu.id = c.creator_id
    where c.status = 'open' and c.invited_id = ${userId} and c.opponent_id is null
    union all
    select id, case when claim is null then 'report' else 'confirm' end, other, game, stake, team_size, claim, at from (
      select c.id, c.game, c.stake, c.team_size, c.accepted_at as at,
        case when mp.team = 'A' then ou.username else cu.username end as other,
        case
          when c.team_size > 1 then (
            select case when v.report = v.team then 'won' else 'lost' end from match_players v
            where v.challenge_id = c.id and v.team <> mp.team and v.report is not null
            order by v.joined_at limit 1)
          when mp.team = 'A' and c.opponent_report is not null then case when c.opponent_report = c.opponent_id then 'won' else 'lost' end
          when mp.team = 'B' and c.creator_report is not null then case when c.creator_report = c.creator_id then 'won' else 'lost' end
        end as claim
      from challenges c
      join match_players mp on mp.challenge_id = c.id and mp.user_id = ${userId}
      join users cu on cu.id = c.creator_id join users ou on ou.id = c.opponent_id
      where c.status = 'accepted' and (case
        when c.team_size > 1 then mp.report is null
        when mp.team = 'A' then c.creator_report is null
        else c.opponent_report is null end)
    ) r
    union all
    select c.id, 'dispute', case when mp.team = 'A' then ou.username else cu.username end, c.game, c.stake, c.team_size, null, c.accepted_at
    from challenges c
    join match_players mp on mp.challenge_id = c.id and mp.user_id = ${userId}
    join users cu on cu.id = c.creator_id join users ou on ou.id = c.opponent_id
    where c.status = 'disputed'
    order by at desc nulls last limit 20`;
}

export async function alertCount(userId: string) {
  return (await alertsFor(userId)).length;
}
