import { sql } from '@/lib/db';
import { cleanLabel } from '@/lib/attribution';

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse/i;

/** Records one anonymous waitlist page view: source and campaign only. */
export async function POST(req: Request) {
  if (BOTS.test(req.headers.get('user-agent') ?? '')) return new Response(null, { status: 204 });
  const text = (await req.text()).slice(0, 500);
  let body: { source?: unknown; campaign?: unknown } = {};
  try {
    body = JSON.parse(text);
  } catch {}
  const source = cleanLabel(body.source) ?? 'direct';
  const campaign = cleanLabel(body.campaign);
  await sql`insert into waitlist_views (source, campaign) values (${source}, ${campaign})`;
  return new Response(null, { status: 204 });
}
