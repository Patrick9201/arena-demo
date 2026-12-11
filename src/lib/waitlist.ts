import 'server-only';
import { sql } from './db';
import { WAITLIST_BOOST } from './config';

export type WaitlistStatus = {
  gamertag: string;
  code: string;
  position: number;
  total: number;
  referrals: number;
};

export type WaitlistRow = {
  id: string;
  email: string;
  gamertag: string;
  state: string;
  games: string[];
  rival: string | null;
  code: string;
  referrer: string | null;
  referrals: number;
  position: number;
  created_at: Date;
};

/**
 * Everyone's place in line. Join order, moved up WAITLIST_BOOST spots per friend who joined
 * with your link. Ties go to whoever joined first.
 */
const ranked = (boost: number) => sql`
  with refs as (
    select referred_by as id, count(*)::int as n from waitlist where referred_by is not null group by referred_by
  ), scored as (
    select w.*, coalesce(r.n, 0) as referrals,
           row_number() over (order by w.id) - ${boost}::int * coalesce(r.n, 0) as score
    from waitlist w left join refs r on r.id = w.id
  )
  select *, row_number() over (order by score, id)::int as position from scored`;

export async function waitlistCount() {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from waitlist`;
  return r.n;
}

export async function waitlistStatus(code: string): Promise<WaitlistStatus | null> {
  if (!/^[a-z0-9]{4,16}$/.test(code)) return null;
  const rows = await sql<WaitlistStatus[]>`
    select r.gamertag, r.code, r.position, r.referrals, (select count(*)::int from waitlist) as total
    from (${ranked(WAITLIST_BOOST)}) r where r.code = ${code}`;
  return rows[0] ?? null;
}

/** Full list for admins, best position first. */
export async function waitlistAll(): Promise<WaitlistRow[]> {
  return sql<WaitlistRow[]>`
    select r.id::text, r.email, r.gamertag, r.state, r.games, r.rival, r.code, r.referrals, r.position, r.created_at,
           p.gamertag as referrer
    from (${ranked(WAITLIST_BOOST)}) r left join waitlist p on p.id = r.referred_by
    order by r.position`;
}
