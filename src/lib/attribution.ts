/**
 * Where a waitlist visit came from. Shared by the browser (to read the URL and referrer)
 * and the server (to clean what the browser sent). No cookies, no IDs, nothing personal.
 */
export type Attribution = { source: string; campaign: string | null };

const SITES: [RegExp, string][] = [
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'],
  [/(^|\.)google\./, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)(discord\.com|discord\.gg|discordapp\.com)$/, 'discord'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(instagram\.com|facebook\.com|fb\.com|l\.facebook\.com)$/, 'meta'],
  [/(^|\.)twitch\.tv$/, 'twitch'],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com)$/, 'email'],
];

/** Lowercase label of letters, numbers, dot, dash, underscore; anything else becomes null. */
export function cleanLabel(v: unknown, max = 40): string | null {
  const s = String(v ?? '').trim().toLowerCase().replace(/[\s+]+/g, '_').slice(0, max);
  return /^[a-z0-9._-]+$/.test(s) ? s : null;
}

function siteOf(referrer: string, ownHost: string): string | null {
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host || host === ownHost) return null;
  for (const [re, name] of SITES) if (re.test(host)) return name;
  return cleanLabel(host.replace(/^www\./, ''));
}

/** utm_source wins, then a friend's ?r= link, then the referring site, then "direct". */
export function attribute(search: string, referrer: string, ownHost: string): Attribution {
  const q = new URLSearchParams(search);
  const campaign = cleanLabel(q.get('utm_campaign'));
  const utm = cleanLabel(q.get('utm_source'));
  if (utm) return { source: utm === 'twitter' || utm === 't.co' ? 'x' : utm, campaign };
  if (cleanLabel(q.get('r'), 16)) return { source: 'referral', campaign };
  return { source: siteOf(referrer, ownHost) ?? 'direct', campaign };
}
