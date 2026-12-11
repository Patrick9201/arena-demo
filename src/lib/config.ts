export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Rematchr';
export const SIGNUP_CREDITS = 1000;
export const REFERRAL_CREDITS = 100;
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
