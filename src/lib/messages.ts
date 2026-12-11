import 'server-only';
import { sql } from './db';

export const MESSAGE_MAX = 1000;
/** Most messages one player can send in a minute. */
export const MESSAGES_PER_MINUTE = 20;
export const REPORT_REASONS = ['Harassment or hate', 'Spam or scam', 'Cheating or match fixing', 'Something else'];

export type Report = { id: number; reporter: string; reported: string; reason: string; details: string; created_at: Date; recent: string[] };

/** Open reports for admins, with the reported player's last messages to the reporter. */
export async function openReports() {
  return sql<Report[]>`
    select r.id, ru.username as reporter, pu.username as reported, r.reason, r.details, r.created_at,
      coalesce((select array_agg(body order by id desc) from (
        select id, body from messages where sender_id = r.reported_id and recipient_id = r.reporter_id order by id desc limit 5) m), '{}') as recent
    from reports r join users ru on ru.id = r.reporter_id join users pu on pu.id = r.reported_id
    where r.resolved_at is null order by r.created_at limit 100`;
}

/** Friends = players who follow each other. */
export async function friendsOf(userId: string) {
  return sql<{ id: string; username: string }[]>`
    select u.id, u.username from follows a
    join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
    join users u on u.id = a.followee_id
    where a.follower_id = ${userId} order by lower(u.username)`;
}

/** People who follow you that you don't follow back: pending friend requests. */
export async function friendRequests(userId: string) {
  return sql<{ id: string; username: string }[]>`
    select u.id, u.username from follows f join users u on u.id = f.follower_id
    where f.followee_id = ${userId}
      and not exists (select 1 from follows b where b.follower_id = ${userId} and b.followee_id = f.follower_id)
    order by f.created_at desc limit 50`;
}

export type Relation = { iFollow: boolean; theyFollow: boolean; friends: boolean; played: boolean; iBlocked: boolean; blockedMe: boolean; canMessage: boolean };

export async function relation(me: string, other: string): Promise<Relation> {
  const [r] = await sql<Omit<Relation, 'friends' | 'canMessage'>[]>`
    select
      exists (select 1 from follows where follower_id = ${me} and followee_id = ${other}) as "iFollow",
      exists (select 1 from follows where follower_id = ${other} and followee_id = ${me}) as "theyFollow",
      exists (select 1 from challenges where status = 'settled' and
        ((creator_id = ${me} and opponent_id = ${other}) or (creator_id = ${other} and opponent_id = ${me}))) as played,
      exists (select 1 from blocks where blocker_id = ${me} and blocked_id = ${other}) as "iBlocked",
      exists (select 1 from blocks where blocker_id = ${other} and blocked_id = ${me}) as "blockedMe"`;
  const friends = r.iFollow && r.theyFollow;
  return { ...r, friends, canMessage: me !== other && !r.iBlocked && !r.blockedMe && (friends || r.played) };
}

export type Conversation = { username: string; body: string; from_me: boolean; created_at: Date; unread: number };

/** One row per person you've messaged with, newest first. */
export async function conversations(userId: string) {
  return sql<Conversation[]>`
    with mine as (
      select m.*, case when m.sender_id = ${userId} then m.recipient_id else m.sender_id end as other
      from messages m where m.sender_id = ${userId} or m.recipient_id = ${userId}
    ), last as (
      select distinct on (other) other, body, sender_id = ${userId} as from_me, created_at from mine order by other, id desc
    )
    select u.username, l.body, l.from_me, l.created_at,
      (select count(*)::int from mine x where x.other = l.other and x.recipient_id = ${userId} and x.read_at is null) as unread
    from last l join users u on u.id = l.other order by l.created_at desc limit 100`;
}

export type Message = { id: number; body: string; from_me: boolean; created_at: Date };

export async function thread(me: string, other: string) {
  const rows = await sql<Message[]>`
    select id, body, sender_id = ${me} as from_me, created_at from messages
    where (sender_id = ${me} and recipient_id = ${other}) or (sender_id = ${other} and recipient_id = ${me})
    order by id desc limit 100`;
  return rows.reverse();
}

export async function markRead(me: string, other: string) {
  await sql`update messages set read_at = now() where recipient_id = ${me} and sender_id = ${other} and read_at is null`;
}

export async function unreadCount(userId: string) {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from messages where recipient_id = ${userId} and read_at is null`;
  return r.n;
}
