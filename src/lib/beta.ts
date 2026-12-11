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
    select i.code, i.note, i.created_at, i.used_at, u.username,
      (select count(*)::int from challenges c
        where c.status <> 'cancelled' and c.opponent_id is not null
          and u.id in (c.creator_id, c.opponent_id)) as matches,
      (select count(*)::int from challenges c
        where u.id in (c.creator_id, c.opponent_id)
          -- Both players reported and named different winners (open, settled or voided).
          and c.creator_report is not null and c.opponent_report is not null
          and c.creator_report <> c.opponent_report) as disputes,
      (select max(coalesce(c.settled_at, c.accepted_at, c.created_at)) from challenges c
        where u.id in (c.creator_id, c.opponent_id)) as last_match_at
    from beta_invites i left join users u on u.id = i.used_by
    order by i.created_at desc, i.code`;
}
