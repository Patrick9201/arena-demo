import 'server-only';
import { sql } from './db';
import { WAITLIST_GOAL, WAITLIST_GOAL_HOURS, WAITLIST_GOAL_START } from './config';

export type SourceRow = { source: string; views: number; signups: number };
export type CampaignRow = { source: string; campaign: string; views: number; signups: number };
export type ReferrerRow = { gamertag: string; referrals: number };
export type Pace = {
  goal: number;
  start: Date;
  end: Date;
  signups: number;
  hoursElapsed: number;
  hoursLeft: number;
  perHour: number;
  neededPerHour: number;
  projected: number;
  /** Signups per hour of the goal window, index 0 = first hour. Future hours are null. */
  hourly: (number | null)[];
};

// Signups from before source tracking: a ?r= join was a referral, anything else is unknown.
const SOURCE = sql`coalesce(w.source, case when w.referred_by is not null then 'referral' else 'untracked' end)`;

export async function sourceStats(since: Date | null): Promise<SourceRow[]> {
  return sql<SourceRow[]>`
    with v as (
      select source, count(*)::int as n from waitlist_views
      where ${since}::timestamptz is null or created_at >= ${since} group by source
    ), s as (
      select ${SOURCE} as source, count(*)::int as n from waitlist w
      where ${since}::timestamptz is null or w.created_at >= ${since} group by 1
    )
    select coalesce(v.source, s.source) as source, coalesce(v.n, 0) as views, coalesce(s.n, 0) as signups
    from v full join s on s.source = v.source
    order by signups desc, views desc, source`;
}

export async function campaignStats(since: Date | null): Promise<CampaignRow[]> {
  return sql<CampaignRow[]>`
    with v as (
      select source, campaign, count(*)::int as n from waitlist_views
      where campaign is not null and (${since}::timestamptz is null or created_at >= ${since}) group by 1, 2
    ), s as (
      select ${SOURCE} as source, w.campaign, count(*)::int as n from waitlist w
      where w.campaign is not null and (${since}::timestamptz is null or w.created_at >= ${since}) group by 1, 2
    )
    select coalesce(v.source, s.source) as source, coalesce(v.campaign, s.campaign) as campaign,
           coalesce(v.n, 0) as views, coalesce(s.n, 0) as signups
    from v full join s on s.source = v.source and s.campaign = v.campaign
    order by signups desc, views desc
    limit 25`;
}

export async function topReferrers(since: Date | null): Promise<ReferrerRow[]> {
  return sql<ReferrerRow[]>`
    select p.gamertag, count(*)::int as referrals
    from waitlist w join waitlist p on p.id = w.referred_by
    where ${since}::timestamptz is null or w.created_at >= ${since}
    group by p.id, p.gamertag order by referrals desc, p.gamertag limit 10`;
}

export async function pace(now = new Date()): Promise<Pace> {
  const start = new Date(WAITLIST_GOAL_START);
  const end = new Date(start.getTime() + WAITLIST_GOAL_HOURS * 3600_000);
  const rows = await sql<{ h: number; n: number }[]>`
    select floor(extract(epoch from created_at - ${start}::timestamptz) / 3600)::int as h, count(*)::int as n
    from waitlist where created_at >= ${start} and created_at < ${end} group by 1`;
  const elapsedMs = Math.min(Math.max(now.getTime() - start.getTime(), 0), end.getTime() - start.getTime());
  const hoursElapsed = elapsedMs / 3600_000;
  const hoursLeft = WAITLIST_GOAL_HOURS - hoursElapsed;
  const signups = rows.reduce((t, r) => t + r.n, 0);
  const perHour = hoursElapsed > 0 ? signups / hoursElapsed : 0;
  const byHour = new Map(rows.map((r) => [r.h, r.n]));
  const hourly = Array.from({ length: WAITLIST_GOAL_HOURS }, (_, h) => (h < Math.ceil(hoursElapsed) ? byHour.get(h) ?? 0 : null));
  return {
    goal: WAITLIST_GOAL,
    start,
    end,
    signups,
    hoursElapsed,
    hoursLeft,
    perHour,
    neededPerHour: hoursLeft > 0 ? Math.max(WAITLIST_GOAL - signups, 0) / hoursLeft : 0,
    projected: Math.round(signups + perHour * hoursLeft),
    hourly,
  };
}
