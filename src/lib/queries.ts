import 'server-only';
import { sql } from './db';
import { STALE_MATCH_HOURS } from './config';

export type ChallengeRow = {
  id: string;
  game: string;
  mode: string;
  rules: string;
  stake: number;
  status: string;
  rake: number;
  created_at: Date;
  settled_at: Date | null;
  accepted_at: Date | null;
  creator_id: string;
  opponent_id: string | null;
  invited_id: string | null;
  winner_id: string | null;
  creator_report: string | null;
  opponent_report: string | null;
  creator_name: string;
  opponent_name: string | null;
  creator_xbox: string | null;
  opponent_xbox: string | null;
  invited_name: string | null;
  winner_name: string | null;
  team_size: number;
  winning_team: 'A' | 'B' | null;
  player_count: number;
  disputed_at: Date | null;
  first_report_at: Date | null;
  reviewed_at: Date | null;
  decision_note: string | null;
  counter_of: string | null;
};

const base = () => sql`
  select c.*, cu.username as creator_name, ou.username as opponent_name,
         cu.xbox_gamertag as creator_xbox, ou.xbox_gamertag as opponent_xbox,
         iu.username as invited_name, wu.username as winner_name,
         (select count(*)::int from match_players mp where mp.challenge_id = c.id) as player_count
  from challenges c
  join users cu on cu.id = c.creator_id
  left join users ou on ou.id = c.opponent_id
  left join users iu on iu.id = c.invited_id
  left join users wu on wu.id = c.winner_id`;

export async function getChallenge(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql<ChallengeRow[]>`${base()} where c.id = ${id}`;
  return rows[0] ?? null;
}

/** The counter-offer that replaced a cancelled challenge, if any. */
export async function counterFor(id: string) {
  const [r] = await sql<{ id: string; stake: number }[]>`select id, stake from challenges where counter_of = ${id} limit 1`;
  return r ?? null;
}

export async function openChallenges(viewerId: string | null, limit = 30) {
  return sql<ChallengeRow[]>`${base()}
    where c.status = 'open' and (c.invited_id is null or c.invited_id = ${viewerId} or c.creator_id = ${viewerId})
    order by c.created_at desc limit ${limit}`;
}

export async function myActive(userId: string) {
  return sql<ChallengeRow[]>`${base()}
    where (c.invited_id = ${userId} or exists (select 1 from match_players mp where mp.challenge_id = c.id and mp.user_id = ${userId}))
      and c.status in ('open','accepted','disputed')
    order by c.created_at desc`;
}

export async function feed(userId: string, limit = 30) {
  return sql<ChallengeRow[]>`${base()}
    where c.status = 'settled' and (
      exists (select 1 from match_players mp where mp.challenge_id = c.id and (mp.user_id = ${userId}
        or mp.user_id in (select followee_id from follows where follower_id = ${userId}))))
    order by c.settled_at desc limit ${limit}`;
}

/** Accounts made by automated testing on the live site. Kept out of public lists. */
const QA_ACCOUNTS = '^(qalive|qa_claude)';

export async function recentResults(limit = 20) {
  return sql<ChallengeRow[]>`${base()} where c.status = 'settled'
    and not exists (select 1 from users q where q.id in (c.creator_id, c.opponent_id) and q.username ~* ${QA_ACCOUNTS})
    order by c.settled_at desc limit ${limit}`;
}

export async function history(userId: string, limit = 50) {
  return sql<(ChallengeRow & { my_team: 'A' | 'B' })[]>`
    select h.*, (select mp.team from match_players mp where mp.challenge_id = h.id and mp.user_id = ${userId}) as my_team
    from (${base()}
      where exists (select 1 from match_players mp where mp.challenge_id = c.id and mp.user_id = ${userId})
        and c.status in ('settled','disputed','cancelled')) h
    order by coalesce(h.settled_at, h.created_at) desc limit ${limit}`;
}

/** Matches an admin needs to decide: disputes, plus matches with no result STALE_MATCH_HOURS after they started (#50). */
export async function disputes() {
  return sql<ChallengeRow[]>`${base()}
    where c.status = 'disputed'
       or (c.status = 'accepted' and c.accepted_at < now() - make_interval(hours => ${STALE_MATCH_HOURS}))
    order by c.created_at`;
}

export type Profile = {
  id: string;
  username: string;
  xbox_gamertag: string | null;
  bio: string;
  show_amounts: boolean;
  is_private: boolean;
  balance: number;
  created_at: Date;
  wins: number;
  losses: number;
  net: number;
  followers: number;
  following: number;
};

export async function getProfile(username: string) {
  const rows = await sql<Profile[]>`
    select u.id, u.username, u.xbox_gamertag, u.bio, u.show_amounts, u.is_private, u.balance, u.created_at,
      (select count(*)::int from challenges c join match_players mp on mp.challenge_id = c.id
         where c.status = 'settled' and mp.user_id = u.id and mp.team = c.winning_team) as wins,
      (select count(*)::int from challenges c join match_players mp on mp.challenge_id = c.id
         where c.status = 'settled' and mp.user_id = u.id and mp.team <> c.winning_team) as losses,
      coalesce((select sum(l.amount)::int from ledger l join challenges c on c.id = l.challenge_id
         where l.user_id = u.id and l.kind in ('escrow','refund','payout') and c.status in ('settled','cancelled')), 0) as net,
      (select count(*)::int from follows where followee_id = u.id) as followers,
      (select count(*)::int from follows where follower_id = u.id) as following
    from users u where lower(u.username) = lower(${username})`;
  return rows[0] ?? null;
}

export async function isFollowing(followerId: string, followeeId: string) {
  const r = await sql`select 1 from follows where follower_id = ${followerId} and followee_id = ${followeeId}`;
  return r.length > 0;
}

export async function followList(userId: string, which: 'followers' | 'following') {
  return which === 'followers'
    ? sql<{ username: string }[]>`select u.username from follows f join users u on u.id = f.follower_id where f.followee_id = ${userId} order by f.created_at desc`
    : sql<{ username: string }[]>`select u.username from follows f join users u on u.id = f.followee_id where f.follower_id = ${userId} order by f.created_at desc`;
}

export type BoardOpts = { by?: 'record' | 'credits'; game?: string; week?: boolean };

/** Site leaderboard. By record (wins, then fewest losses) or by credits won from matches (net of entries,
 * refunds and payouts; bonuses don't count). The credits board lists only players who share amounts.
 * Optional game filter and "this week" window (settled in the last 7 days). */
export async function leaderboard(limit = 50, opts: BoardOpts = {}) {
  const game = opts.game ?? null;
  const since = opts.week ? sql`and c.settled_at > now() - interval '7 days'` : sql``;
  const byGame = game ? sql`and c.game = ${game}` : sql``;
  if (opts.by === 'credits') {
    return sql<{ username: string; wins: number; losses: number; net: number }[]>`
      select u.username,
        count(distinct c.id) filter (where mp.team = c.winning_team)::int as wins,
        count(distinct c.id) filter (where mp.team <> c.winning_team)::int as losses,
        coalesce((select sum(l.amount)::int from ledger l join challenges c2 on c2.id = l.challenge_id
          where l.user_id = u.id and l.kind in ('escrow','refund','payout') and c2.status = 'settled'
            ${game ? sql`and c2.game = ${game}` : sql``}
            ${opts.week ? sql`and c2.settled_at > now() - interval '7 days'` : sql``}), 0) as net
      from users u join match_players mp on mp.user_id = u.id
      join challenges c on c.id = mp.challenge_id and c.status = 'settled' ${byGame} ${since}
      where u.username !~* ${QA_ACCOUNTS} and u.show_amounts and not u.is_private
      group by u.id order by net desc, wins desc limit ${limit}`;
  }
  return sql<{ username: string; wins: number; losses: number; net: number | null }[]>`
    select u.username,
      count(*) filter (where mp.team = c.winning_team)::int as wins,
      count(*) filter (where mp.team <> c.winning_team)::int as losses,
      null::int as net
    from users u join match_players mp on mp.user_id = u.id
    join challenges c on c.id = mp.challenge_id and c.status = 'settled' ${byGame} ${since}
    where u.username !~* ${QA_ACCOUNTS} and not u.is_private
    group by u.id order by wins desc, losses asc limit ${limit}`;
}

export async function ledgerFor(userId: string) {
  return sql<{ id: number; amount: number; kind: string; created_at: Date; challenge_id: string | null }[]>`
    select id, amount, kind, created_at, challenge_id from ledger where user_id = ${userId} order by id desc limit 100`;
}

export async function searchUsers(q: string) {
  return sql<{ username: string }[]>`select username from users where username ilike ${'%' + q + '%'} and username !~* ${QA_ACCOUNTS} order by username limit 20`;
}

export type ProofRow = {
  id: string; user_id: string; username: string; bytes: number; created_at: Date;
  taken_at: Date | null;
  /** The photo's own date is from before this match started. */
  before_match: boolean;
  /** Someone uploaded the exact same image earlier: who, and whether it was in this match. */
  dup_username: string | null;
  dup_same_match: boolean | null;
};

/** Proof columns plus the checks. A copy from the same match is shown first, since that is the one in dispute. Needs `p` (proofs), `u` (uploader) and `c` (challenge) in scope. */
const PROOF_COLS = sql`
  p.id, p.user_id, u.username, p.bytes, p.created_at, p.taken_at,
  coalesce(p.taken_at < c.accepted_at - case when p.taken_tz then interval '10 minutes' else interval '14 hours' end, false) as before_match,
  d.username as dup_username, d.same_match as dup_same_match`;
const PROOF_DUP = sql`
  left join lateral (
    select du.username, q.challenge_id = p.challenge_id as same_match
    from proofs q join users du on du.id = q.user_id
    where q.sha256 = p.sha256 and q.id <> p.id and q.created_at < p.created_at
      and not (q.user_id = p.user_id and q.challenge_id = p.challenge_id)
    order by q.challenge_id = p.challenge_id desc, q.created_at limit 1
  ) d on true`;

/** Proof metadata for a match (never the image bytes). */
export async function proofsFor(challengeId: string) {
  return sql<ProofRow[]>`
    select ${PROOF_COLS}
    from proofs p join users u on u.id = p.user_id join challenges c on c.id = p.challenge_id ${PROOF_DUP}
    where p.challenge_id = ${challengeId} order by p.created_at`;
}

/** Proof metadata for many matches at once, grouped by match. */
export async function proofsForMany(challengeIds: string[]) {
  const out = new Map<string, ProofRow[]>();
  if (!challengeIds.length) return out;
  const rows = await sql<(ProofRow & { challenge_id: string })[]>`
    select p.challenge_id, ${PROOF_COLS}
    from proofs p join users u on u.id = p.user_id join challenges c on c.id = p.challenge_id ${PROOF_DUP}
    where p.challenge_id = any(${challengeIds}::uuid[]) order by p.created_at`;
  for (const r of rows) out.set(r.challenge_id, [...(out.get(r.challenge_id) ?? []), r]);
  return out;
}

/** One proof image, with everyone in the match so the caller can check access. */
export async function getProofImage(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql<{ mime: string; data: Buffer; players: string[] }[]>`
    select p.mime, p.data,
      array(select mp.user_id::text from match_players mp where mp.challenge_id = p.challenge_id) as players
    from proofs p where p.id = ${id}`;
  return rows[0] ?? null;
}

/** Gamertags to suggest in the opponent box: recent opponents first, then people you follow. */
export async function opponentSuggestions(userId: string, limit = 20) {
  const rows = await sql<{ username: string }[]>`
    select username from (
      select u.username, max(c.created_at) as at, 0 as pri
      from match_players me join match_players o on o.challenge_id = me.challenge_id and o.user_id <> me.user_id
      join challenges c on c.id = me.challenge_id join users u on u.id = o.user_id
      where me.user_id = ${userId}
      group by u.username
      union all
      select u.username, f.created_at as at, 1 as pri
      from follows f join users u on u.id = f.followee_id where f.follower_id = ${userId}
    ) s group by username order by min(pri), max(at) desc limit ${limit}`;
  return rows.map((r) => r.username);
}

/** True when the player has never finished or joined a match (drives the home "Start here" card). */
export async function isNewPlayer(userId: string) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from challenges c join match_players mp on mp.challenge_id = c.id
    where mp.user_id = ${userId} and c.status in ('accepted','disputed','settled')`;
  return r.n === 0;
}

/* ---------- Rivalries ----------
 * Head-to-head is counted player vs player over settled matches. When team matches land,
 * point these two functions at the participants table: a "meeting" is any settled match
 * where the two players were on opposite sides, and the winner is whichever side won. */

export type HeadToHead = { aWins: number; bWins: number; total: number; streakName: string | null; streak: number };

export async function headToHead(a: string, b: string): Promise<HeadToHead> {
  // A meeting is any settled match (1v1 or team) where a and b were on opposite sides.
  const rows = await sql<{ winner_id: string }[]>`
    select case when pa.team = c.winning_team then ${a}::uuid else ${b}::uuid end as winner_id
    from challenges c
    join match_players pa on pa.challenge_id = c.id and pa.user_id = ${a}
    join match_players pb on pb.challenge_id = c.id and pb.user_id = ${b} and pb.team <> pa.team
    where c.status = 'settled'
    order by c.settled_at desc`;
  const aWins = rows.filter((r) => r.winner_id === a).length;
  let streak = 0;
  for (const r of rows) { if (r.winner_id === rows[0].winner_id) streak++; else break; }
  return { aWins, bWins: rows.length - aWins, total: rows.length, streakName: rows[0]?.winner_id ?? null, streak };
}

export type Rival = { username: string; wins: number; losses: number; last_at: Date };

/** The opponents a player has met most, with the player's record against each. */
export async function topRivals(userId: string, limit = 3) {
  return sql<Rival[]>`
    select u.username,
      count(*) filter (where me.team = c.winning_team)::int as wins,
      count(*) filter (where me.team <> c.winning_team)::int as losses,
      max(c.settled_at) as last_at
    from match_players me
    join match_players o on o.challenge_id = me.challenge_id and o.team <> me.team
    join challenges c on c.id = me.challenge_id and c.status = 'settled'
    join users u on u.id = o.user_id
    where me.user_id = ${userId}
    group by u.username order by count(*) desc, max(c.settled_at) desc limit ${limit}`;
}

export type AiVerdict = { challenge_id: string; winner_name: string | null; confidence: string; score: string; reason: string; proof_count: number; created_at: Date };

export async function aiVerdictsFor(challengeIds: string[]) {
  const out = new Map<string, AiVerdict>();
  if (!challengeIds.length) return out;
  const rows = await sql<AiVerdict[]>`
    select v.challenge_id, u.username as winner_name, v.confidence, v.score, v.reason, v.proof_count, v.created_at
    from ai_verdicts v left join users u on u.id = v.suggested_winner
    where v.challenge_id = any(${challengeIds}::uuid[])`;
  for (const r of rows) out.set(r.challenge_id, r);
  return out;
}

export type RosterRow = { user_id: string; username: string; team: 'A' | 'B'; xbox_gamertag: string | null; report: 'A' | 'B' | null };

/** Everyone in a match, captains first, in join order. */
export async function rosterFor(challengeId: string) {
  return sql<RosterRow[]>`
    select mp.user_id, u.username, mp.team, u.xbox_gamertag, mp.report
    from match_players mp join users u on u.id = mp.user_id
    join challenges c on c.id = mp.challenge_id
    where mp.challenge_id = ${challengeId}
    order by mp.team, (mp.user_id in (c.creator_id, c.opponent_id)) desc, mp.joined_at`;
}

/** True when any player in the match turned off "Show amounts" in Settings. */
export async function amountsHidden(challengeId: string) {
  const [r] = await sql<{ hidden: boolean }[]>`
    select coalesce(bool_or(not u.show_amounts), false) as hidden
    from match_players mp join users u on u.id = mp.user_id where mp.challenge_id = ${challengeId}`;
  return r?.hidden ?? false;
}
