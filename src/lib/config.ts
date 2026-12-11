export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Arena';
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
/** Sign in with Xbox: on when a Microsoft app (client) ID is set. */
export const XBOX_ENABLED = !!process.env.XBOX_CLIENT_ID;
