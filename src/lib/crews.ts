import { sql } from './db';

export const CREW_MAX_MEMBERS = 50;
export const CREW_MAX_PER_USER = 10;

export type Crew = { id: string; name: string; code: string; owner_id: string; members: number };
export type CrewRow = { username: string; wins: number; losses: number; net: number; played: number };
export type CrewRival = { a: string; b: string; a_wins: number; b_wins: number; played: number };
export type CrewMatch = { id: string; game: string; winner: string | null; players: string[]; settled_at: Date };

export async function crewByCode(code: string) {
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;
  const [c] = await sql<Crew[]>`
    select c.id, c.name, c.code, c.owner_id, (select count(*)::int from crew_members m where m.crew_id = c.id) as members
    from crews c where c.code = ${code}`;
  return c ?? null;
}

export async function myCrews(userId: string) {
  return sql<Crew[]>`
    select c.id, c.name, c.code, c.owner_id, (select count(*)::int from crew_members m2 where m2.crew_id = c.id) as members
    from crews c join crew_members m on m.crew_id = c.id and m.user_id = ${userId}
    order by m.joined_at`;
}

export async function isMember(crewId: string, userId: string) {
  const r = await sql`select 1 from crew_members where crew_id = ${crewId} and user_id = ${userId}`;
  return r.length > 0;
}

/** Settled matches where every player is in the crew. */
const inCrew = (crewId: string) => sql`
  select c.id from challenges c
  where c.status = 'settled'
    and not exists (select 1 from match_players mp where mp.challenge_id = c.id
      and mp.user_id not in (select user_id from crew_members where crew_id = ${crewId}))`;

/** Crew standings: wins, losses and net credits from matches inside the crew. Only crew members see this; joining says so. */
export async function crewBoard(crewId: string) {
  return sql<CrewRow[]>`
    with games as (${inCrew(crewId)})
    select u.username,
      count(mp.challenge_id) filter (where mp.team = c.winning_team)::int as wins,
      count(mp.challenge_id) filter (where mp.team <> c.winning_team)::int as losses,
      count(mp.challenge_id)::int as played,
      coalesce((select sum(l.amount) from ledger l
        where l.user_id = u.id and l.challenge_id in (select id from games) and l.kind in ('escrow', 'payout', 'refund')), 0)::int as net
    from crew_members m join users u on u.id = m.user_id
    left join match_players mp on mp.user_id = u.id and mp.challenge_id in (select id from games)
    left join challenges c on c.id = mp.challenge_id
    where m.crew_id = ${crewId}
    group by u.id, u.username
    order by wins desc, losses asc, u.username`;
}

/** The most-played 1v1 pairings inside the crew. */
export async function crewRivals(crewId: string, limit = 3) {
  return sql<CrewRival[]>`
    with games as (${inCrew(crewId)})
    select least(cu.username, ou.username) as a, greatest(cu.username, ou.username) as b,
      count(*) filter (where wu.username = least(cu.username, ou.username))::int as a_wins,
      count(*) filter (where wu.username = greatest(cu.username, ou.username))::int as b_wins,
      count(*)::int as played
    from challenges c
    join users cu on cu.id = c.creator_id join users ou on ou.id = c.opponent_id join users wu on wu.id = c.winner_id
    where c.id in (select id from games) and c.team_size = 1
    group by 1, 2 order by played desc, 1 limit ${limit}`;
}

export async function crewRecent(crewId: string, limit = 10) {
  return sql<CrewMatch[]>`
    with games as (${inCrew(crewId)})
    select c.id, c.game, w.username as winner, c.settled_at,
      array(select u.username from match_players mp join users u on u.id = mp.user_id where mp.challenge_id = c.id order by mp.team, mp.joined_at) as players
    from challenges c left join users w on w.id = c.winner_id
    where c.id in (select id from games) order by c.settled_at desc limit ${limit}`;
}
