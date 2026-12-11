/**
 * Words the play-credit demo must never show (marketing and legal copy rules).
 * Checked on every page the crawler visits, so new copy can't slip through.
 * Use "entry" for what a player puts in, "prize" for the total, "credits" for the unit.
 */
export const BANNED_COPY = /\b(bets?|betting|wagers?|wagering|odds|stakes?|pot|cash ?out|get paid|paid fast|gambl\w*)\b/i;
