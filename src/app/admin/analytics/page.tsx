import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { campaignStats, pace, sourceStats, topReferrers } from '@/lib/analytics';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ET = 'America/New_York';
const fmtTime = (d: Date) => d.toLocaleString('en-US', { timeZone: ET, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
const fmtHour = (d: Date) => d.toLocaleString('en-US', { timeZone: ET, hour: 'numeric' });
const rate = (signups: number, views: number) => (views ? `${Math.round((signups / views) * 100)}%` : '–');

function Stat({ label, value, sub, testId }: { label: string; value: string; sub?: string; testId?: string }) {
  return (
    <div className="card">
      <p className="text-xs uppercase text-muted">{label}</p>
      <p className="text-2xl font-black" data-testid={testId}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

/** One bar per hour of the goal window. Height = signups that hour; hover shows the count. */
function HourlyBars({ hourly, start }: { hourly: (number | null)[]; start: Date }) {
  const max = Math.max(1, ...hourly.map((n) => n ?? 0));
  const W = 24, GAP = 2, H = 120;
  const width = hourly.length * W;
  return (
    <svg viewBox={`0 0 ${width} ${H + 18}`} className="h-auto w-full" role="img" aria-label="Signups per hour during the goal window">
      <line x1={0} x2={width} y1={H} y2={H} stroke="currentColor" strokeOpacity={0.2} />
      {hourly.map((n, i) => {
        const at = new Date(start.getTime() + i * 3600_000);
        const h = n ? Math.max(4, (n / max) * (H - 14)) : 0;
        return (
          <g key={i}>
            <title>{`${fmtHour(at)} ET: ${n === null ? 'not yet' : `${n} signup${n === 1 ? '' : 's'}`}`}</title>
            <rect x={i * W} y={0} width={W} height={H + 18} fill="transparent" />
            {n !== null && n > 0 && (
              <>
                <rect x={i * W + GAP} y={H - h} width={W - GAP * 2} height={h} rx={4} fill="var(--color-brand)" />
                {n === max && <text x={i * W + W / 2} y={H - h - 3} textAnchor="middle" fontSize={10} fill="currentColor">{n}</text>}
              </>
            )}
            {n === null && <rect x={i * W + GAP} y={H - 2} width={W - GAP * 2} height={2} fill="currentColor" opacity={0.15} />}
            {i % 3 === 0 && <text x={i * W + W / 2} y={H + 13} textAnchor="middle" fontSize={9} fill="currentColor" opacity={0.6}>{fmtHour(at)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export default async function AdminAnalytics({ searchParams }: Props) {
  const me = await currentUser();
  if (!isAdmin(me)) notFound();
  const { range } = await searchParams;
  const all = range === 'all';
  const p = await pace();
  const since = all ? null : p.start;
  const [sources, campaigns, referrers] = await Promise.all([sourceStats(since), campaignStats(since), topReferrers(since)]);
  const views = sources.reduce((t, s) => t + s.views, 0);
  const signups = sources.reduce((t, s) => t + s.signups, 0);
  const done = p.hoursLeft <= 0;
  const onPace = p.signups >= p.goal || p.projected >= p.goal;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Waitlist analytics</h1>
        <div className="flex gap-2">
          <Link href="/admin/waitlist" className="btn-ghost">Waitlist</Link>
          <Link href="/admin" className="btn-ghost">Disputes</Link>
        </div>
      </div>

      <section className="space-y-3" aria-labelledby="pace-h">
        <h2 id="pace-h" className="font-bold">
          Goal: {p.goal} signups by {fmtTime(p.end)}
          <span className={`ml-2 rounded px-2 py-0.5 text-xs ${onPace ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`} data-testid="pace-status">
            {p.signups >= p.goal ? '✓ Goal hit' : done ? '✕ Missed' : onPace ? '✓ On pace' : '! Behind pace'}
          </span>
        </h2>
        <div className="h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={p.goal} aria-valuenow={p.signups} aria-label="Signups toward goal">
          <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (p.signups / p.goal) * 100)}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Signups in window" value={`${p.signups} / ${p.goal}`} testId="pace-signups" />
          <Stat label="Per hour so far" value={p.perHour.toFixed(1)} sub={`${p.hoursElapsed.toFixed(1)} h elapsed`} />
          <Stat label="Needed per hour" value={done ? '–' : p.neededPerHour.toFixed(1)} sub={done ? 'Window closed' : `${p.hoursLeft.toFixed(1)} h left`} />
          <Stat label="Projected" value={String(p.projected)} sub="At the current rate" />
        </div>
        <div className="card">
          <p className="mb-2 text-xs uppercase text-muted">Signups per hour (ET), from {fmtTime(p.start)}</p>
          <HourlyBars hourly={p.hourly} start={p.start} />
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="src-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="src-h" className="font-bold">Where people come from</h2>
          <div className="flex gap-2 text-sm">
            <Link href="/admin/analytics" className={all ? 'btn-ghost' : 'btn-primary'} aria-current={!all ? 'page' : undefined}>Goal window</Link>
            <Link href="/admin/analytics?range=all" className={all ? 'btn-primary' : 'btn-ghost'} aria-current={all ? 'page' : undefined}>All time</Link>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Page views" value={String(views)} testId="total-views" />
          <Stat label="Signups" value={String(signups)} />
          <Stat label="Conversion" value={rate(signups, views)} sub="Signups ÷ page views" />
        </div>
        <Table testId="sources" head={['Source', 'Views', 'Signups', 'Conversion']}
          rows={sources.map((s) => [s.source, s.views, s.signups, rate(s.signups, s.views)])} empty="No visits yet." />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-bold">Campaigns (utm_campaign)</h2>
          <Table testId="campaigns" head={['Campaign', 'Source', 'Views', 'Signups', 'Conv.']}
            rows={campaigns.map((c) => [c.campaign, c.source, c.views, c.signups, rate(c.signups, c.views)])}
            empty="No tagged links used yet. Add ?utm_source=x&utm_campaign=name to links." />
        </div>
        <div className="space-y-3">
          <h2 className="font-bold">Top referrers</h2>
          <Table testId="referrers" head={['Gamertag', 'Friends joined']}
            rows={referrers.map((r) => [r.gamertag, r.referrals])} empty="No referral signups yet." />
        </div>
      </section>

      <p className="text-xs text-muted">
        Page views are counted without cookies, IP addresses or device IDs, and reloads are skipped. Signups from before
        tracking started show as &ldquo;untracked&rdquo;, or &ldquo;referral&rdquo; if they used a friend&apos;s link.
      </p>
    </div>
  );
}

function Table({ head, rows, empty, testId }: { head: string[]; rows: (string | number)[][]; empty: string; testId: string }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm" data-testid={testId}>
        <thead className="bg-panel text-xs uppercase text-muted">
          <tr>{head.map((h, i) => <th key={h} className={`p-2 ${i ? 'text-right' : ''}`}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {r.map((c, j) => <td key={j} className={`p-2 ${j ? 'text-right tabular-nums' : 'font-semibold'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
