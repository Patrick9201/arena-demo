export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Rematchr';
export const SIGNUP_CREDITS = 1000;
export const REFERRAL_CREDITS = 100;
/** Anti-farming: a referral reward needs a real match (this stake or more), and caps per inviter per day. */
export const REFERRAL_MIN_STAKE = 25;
/** Referral reward waits until the new player finishes this many qualifying matches against this many different opponents. */
export const REFERRAL_MIN_MATCHES = 3;
export const REFERRAL_MIN_OPPONENTS = 2;
export const REFERRAL_MAX_PER_DAY = 5;
export const RAKE_PERCENT = 10;
export const MAX_STAKE = 500;
export const GAMES = [
  'Call of Duty',
  'Halo Infinite',
  'EA SPORTS FC',
  'NBA 2K',
  'Madden NFL',
  'Rocket League',
  'Fortnite',
];
/** Every game a challenge can be for, grouped for the picker. Video games stay first (and in GAMES for the
 * waitlist). No poker, casino or chance-only games: Rematchr is for games of skill. */
export const GAME_CATEGORIES: { name: string; games: string[] }[] = [
  { name: 'Video games', games: GAMES },
  { name: 'Bar games', games: ['Pool', 'Darts', 'Beer pong', 'Shuffleboard'] },
  { name: 'Backyard', games: ['Cornhole', 'Spikeball', 'KanJam', 'Horseshoes', 'Dye'] },
  { name: 'Court and field', games: ['Pickleball', 'Basketball', 'Tennis', 'Golf', 'Softball', 'Hockey'] },
  { name: 'Board and card', games: ['Chess', 'Monopoly', 'Catan', 'Spades', 'Euchre'] },
];
export const ALL_GAMES = GAME_CATEGORIES.flatMap((c) => c.games);
export const ADMIN_USERNAMES = (process.env.ADMIN_USERNAMES || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
export const PROOF_MAX_BYTES = 3 * 1024 * 1024;
export const PROOF_MAX_PER_PLAYER = 3;
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'playrematchr@gmail.com';
export const POLICIES_UPDATED = 'December 11, 2026';
/** Cheapest Claude model with vision; reads proof screenshots for admins. */
export const AI_MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
export const AI_ENABLED = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_BASE_URL);

/** Spots a waitlist member moves up for each friend who joins with their link. */
export const WAITLIST_BOOST = 5;
export const US_STATES: [string, string][] = [
  ['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],['CO','Colorado'],
  ['CT','Connecticut'],['DE','Delaware'],['DC','District of Columbia'],['FL','Florida'],['GA','Georgia'],['HI','Hawaii'],
  ['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],
  ['ME','Maine'],['MD','Maryland'],['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],
  ['MO','Missouri'],['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],
  ['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],['OK','Oklahoma'],
  ['OR','Oregon'],['PA','Pennsylvania'],['RI','Rhode Island'],['SC','South Carolina'],['SD','South Dakota'],
  ['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],['VA','Virginia'],['WA','Washington'],
  ['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming'],
];

/** Sign in with Xbox: on when a Microsoft app (client) ID is set. */
export const XBOX_ENABLED = !!process.env.XBOX_CLIENT_ID;
/** Largest team match, e.g. 6v6. */
export const MAX_TEAM_SIZE = 6;

/** Waitlist growth goal shown on /admin/analytics: GOAL signups within HOURS of START. */
export const WAITLIST_GOAL = Number(process.env.WAITLIST_GOAL || 200);
export const WAITLIST_GOAL_START = process.env.WAITLIST_GOAL_START || '2026-12-11T05:00:00Z'; // midnight ET, Dec 11 (goal raised to 200 by Pat)
export const WAITLIST_GOAL_HOURS = Number(process.env.WAITLIST_GOAL_HOURS || 24);
/** Rematchr community Discord (permanent invite). */
export const DISCORD_URL = 'https://discord.gg/GX79XU5HT4';

/** A match with no result this many hours after it started can go to an admin (#50). */
export const STALE_MATCH_HOURS = 24;
/** Once one side reports, the other side has this long to report before the first result stands. */
export const REPORT_DEADLINE_HOURS = 24;
/** Disputes: an admin aims to rule within this many hours of the dispute starting. */
export const DISPUTE_DECISION_HOURS = 24;
export const DECISION_NOTE_MAX = 280;
/** Whole hours left until an admin aims to rule on a dispute that started at `start` (0 or less = overdue). */
export function hoursUntilDecision(start: Date | string | null): number | null {
  if (!start) return null;
  return Math.ceil((new Date(start).getTime() + DISPUTE_DECISION_HOURS * 3600_000 - Date.now()) / 3600_000);
}
/** A match nobody reports on (and no admin decides) is cancelled and refunded after this many days. */
export const UNREPORTED_REFUND_DAYS = 7;

/** True once a match has gone STALE_MATCH_HOURS without a result. */
export function isStale(acceptedAt: Date | string | null): boolean {
  return !!acceptedAt && Date.now() - new Date(acceptedAt).getTime() > STALE_MATCH_HOURS * 3600_000;
}

/** Short code players put in their proof photo (on paper, a phone screen, chalk) so it is clearly from this match. */
export function matchCode(challengeId: string) {
  return challengeId.replace(/-/g, '').slice(0, 4).toUpperCase();
}
