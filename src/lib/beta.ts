import 'server-only';
import { randomBytes } from 'node:crypto';
import { sql } from './db';

/** Private beta: when on, new accounts need an unused invite code from /admin/invites. */
export async function inviteOnly() {
  const [row] = await sql`select value from app_settings where key = 'invite_only'`;
  return row?.value === 'on';
}

// No 0/O or 1/I so codes are easy to read out loud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function cleanCode(raw: string) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export type BetaInvite = {
  code: string;
  note: string;
  created_at: Date;
  used_at: Date | null;
  username: string | null;
  matches: number;
  disputes: number;
  last_match_at: Date | null;
};

/** Every invite with simple tester activity, for the admin beta page. */
export async function betaInvites() {
  return sql<BetaInvite[]>`
    with mine as (
      -- Every match a tester is in: as either captain, or as a teammate in a team match.
      select distinct u.id as user_id, c.*
      from beta_invites i join users u on u.id = i.used_by
      join challenges c on u.id in (c.creator_id, c.opponent_id)
        or exists (select 1 from match_players mp where mp.challenge_id = c.id and mp.user_id = u.id)
    )
    select i.code, i.note, i.created_at, i.used_at, u.username,
      (select count(*)::int from mine c
        where c.user_id = u.id and c.status <> 'cancelled' and c.opponent_id is not null) as matches,
      (select count(*)::int from mine c
        where c.user_id = u.id and (c.status = 'disputed'
          -- 1v1: both players reported and named different winners (now settled or voided).
          or (c.creator_report is not null and c.opponent_report is not null
              and c.creator_report <> c.opponent_report))) as disputes,
      (select max(coalesce(c.settled_at, c.accepted_at, c.created_at)) from mine c
        where c.user_id = u.id) as last_match_at
    from beta_invites i left join users u on u.id = i.used_by
    order by i.created_at desc, i.code`;
}
