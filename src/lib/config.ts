export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Rematchr';
export const SIGNUP_CREDITS = 1000;
export const REFERRAL_CREDITS = 100;
/** Anti-farming: a referral reward needs a real match (this stake or more), and caps per inviter per day. */
export const REFERRAL_MIN_STAKE = 25;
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
export const ADMIN_USERNAMES = (process.env.ADMIN_USERNAMES || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
export const PROOF_MAX_BYTES = 3 * 1024 * 1024;
export const PROOF_MAX_PER_PLAYER = 3;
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
