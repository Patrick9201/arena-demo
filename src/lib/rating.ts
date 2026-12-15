import 'server-only';
import { sql } from './db';

/* Per-game skill rating (Elo). Everyone starts at 1000; each settled match moves the winners up and the
 * losers down by the same amount, more for an upset. Team matches use each team's average rating and
 * move every player on the team by the team's change. Computed from match history on read (no stored
 * state, nothing to migrate); fine at demo scale, cache it if a game passes a few thousand matches. */

export const START_RATING = 1000;
const K = 32;
/** Fewer settled matches than this in a game and the rating shows as "New". */
export const PROVISIONAL_MATCHES = 3;

export type Rating = { rating: number; matches: number };

type Row = { id: string; user_id: string; team: string; winning_team: string };

function compute(rows: Row[]) {
  const r = new Map<string, Rating>();
  const get = (u: string) => r.get(u) ?? { rating: START_RATING, matches: 0 };
  for (let i = 0; i < rows.length; ) {
    const id = rows[i].id;
    const sides: Record<string, string[]> = {};
    let winner = rows[i].winning_team;
    while (i < rows.length && rows[i].id === id) {
      (sides[rows[i].team] ??= []).push(rows[i].user_id);
      winner = rows[i].winning_team;
      i++;
    }
    const teams = Object.keys(sides);
    if (teams.length !== 2) continue;
    const avg = (t: string) => sides[t].reduce((s, u) => s + get(u).rating, 0) / sides[t].length;
    const [a, b] = teams;
    const ea = 1 / (1 + 10 ** ((avg(b) - avg(a)) / 400));
    const delta = K * ((winner === a ? 1 : 0) - ea);
    for (const u of sides[a]) { const x = get(u); r.set(u, { rating: x.rating + delta, matches: x.matches + 1 }); }
    for (const u of sides[b]) { const x = get(u); r.set(u, { rating: x.rating - delta, matches: x.matches + 1 }); }
  }
  return r;
}

async function gameRows(game: string) {
  return sql<Row[]>`
    select c.id, mp.user_id, mp.team, c.winning_team from challenges c
    join match_players mp on mp.challenge_id = c.id
    where c.status = 'settled' and c.winning_team is not null and c.game = ${game}
    order by c.settled_at, c.id`;
}

/** Ratings of some players in one game (unrated players get the starting rating, 0 matches). */
export async function ratingsIn(game: string, userIds: string[]) {
  const all = compute(await gameRows(game));
  return new Map(userIds.map((u) => [u, all.get(u) ?? { rating: START_RATING, matches: 0 }]));
}

/** A player's rating in every game they have a settled match in, most played first. */
export async function ratingsFor(userId: string) {
  const games = await sql<{ game: string }[]>`
    select c.game from challenges c join match_players mp on mp.challenge_id = c.id
    where mp.user_id = ${userId} and c.status = 'settled' and c.winning_team is not null
    group by c.game order by count(*) desc, c.game limit 12`;
  const out: (Rating & { game: string })[] = [];
  for (const { game } of games) {
    const x = compute(await gameRows(game)).get(userId);
    if (x) out.push({ game, rating: Math.round(x.rating), matches: x.matches });
  }
  return out;
}

export const ratingLabel = (x: Rating) => (x.matches < PROVISIONAL_MATCHES ? 'New' : String(Math.round(x.rating)));
