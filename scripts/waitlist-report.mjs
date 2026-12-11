// Waitlist pace report as Markdown: counts only, no emails or gamertags of people who joined.
// Usage: DATABASE_URL=... node scripts/waitlist-report.mjs
import postgres from 'postgres';

const url = process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena';
const local = /localhost|127\.0\.0\.1|\/tmp/.test(url);
const sql = postgres(url, { ssl: local ? false : 'require', prepare: false, max: 1 });
const GOAL = Number(process.env.WAITLIST_GOAL || 200);
const START = new Date(process.env.WAITLIST_GOAL_START || '2026-12-11T05:00:00Z');
const HOURS = Number(process.env.WAITLIST_GOAL_HOURS || 24);
const END = new Date(START.getTime() + HOURS * 3600_000);
const et = (d) => d.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';

const src = sql`coalesce(source, case when referred_by is not null then 'referral' else 'untracked' end)`;
const [[tot], [win], [lastHour], sources, campaigns] = await Promise.all([
  sql`select count(*)::int as n from waitlist`,
  sql`select count(*)::int as n from waitlist where created_at >= ${START} and created_at < ${END}`,
  sql`select count(*)::int as n from waitlist where created_at >= now() - interval '1 hour'`,
  sql`with s as (select ${src} as source, count(*)::int as n from waitlist where created_at >= ${START} group by 1),
          v as (select source, count(*)::int as n from waitlist_views where created_at >= ${START} group by 1)
      select coalesce(s.source, v.source) as source, coalesce(s.n,0) as signups, coalesce(v.n,0) as views
      from s full join v on v.source = s.source order by signups desc, views desc limit 8`,
  sql`with s as (select campaign, count(*)::int as n from waitlist where campaign is not null and created_at >= ${START} group by 1),
          v as (select campaign, count(*)::int as n from waitlist_views where campaign is not null and created_at >= ${START} group by 1)
      select coalesce(s.campaign, v.campaign) as campaign, coalesce(s.n,0) as signups, coalesce(v.n,0) as views
      from s full join v on v.campaign = s.campaign order by signups desc, views desc limit 8`,
]);
await sql.end();

const now = new Date();
const elapsed = Math.min(Math.max((now - START) / 3600_000, 0), HOURS);
const left = HOURS - elapsed;
const rate = elapsed ? win.n / elapsed : 0;
const need = left > 0 ? Math.max(GOAL - win.n, 0) / left : 0;
const projected = Math.round(win.n + rate * left);
const pct = (s, v) => (v ? `${Math.round((s / v) * 100)}%` : '–');
const status = win.n >= GOAL ? '✅ Goal hit' : left <= 0 ? '❌ Window closed' : projected >= GOAL ? '✅ On pace' : '⚠️ Behind pace';

const out = [
  `### Waitlist pace, ${et(now)}: ${status}`,
  ``,
  `**${win.n} / ${GOAL}** signups since ${et(START)} (${tot.n} all time). Last hour: **${lastHour.n}**.`,
  `Rate so far **${rate.toFixed(1)}/h**, need **${need.toFixed(1)}/h** for the remaining ${left.toFixed(1)} h. Projected: **${projected}**.`,
  ``,
  `| Source | Views | Signups | Conv. |`,
  `| --- | ---: | ---: | ---: |`,
  ...sources.map((r) => `| ${r.source} | ${r.views} | ${r.signups} | ${pct(r.signups, r.views)} |`),
  ``,
  campaigns.length ? `| Campaign | Views | Signups | Conv. |\n| --- | ---: | ---: | ---: |\n` + campaigns.map((r) => `| ${r.campaign} | ${r.views} | ${r.signups} | ${pct(r.signups, r.views)} |`).join('\n') : '_No tagged campaigns yet._',
].join('\n');
console.log(out);
