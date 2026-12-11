// Money-integrity checker. Exits 1 if any credit is out of place.
// Safe to run any time, including against production on a schedule.
import postgres from 'postgres';

const url = process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena';
const local = /localhost|127\.0\.0\.1|\/tmp/.test(url);
const sql = postgres(url, { ssl: local ? false : 'require', prepare: false, max: 1 });
const RAKE = Number(process.env.RAKE_PERCENT || 10);

const checks = [
  ['Every balance equals the sum of its ledger entries', sql`
    select u.username, u.balance, coalesce(sum(l.amount), 0)::int as ledger
    from users u left join ledger l on l.user_id = u.id
    group by u.id having u.balance <> coalesce(sum(l.amount), 0)`],
  ['Open challenges hold exactly one stake', sql`
    select c.id from challenges c left join ledger l on l.challenge_id = c.id
    where c.status = 'open' group by c.id having coalesce(sum(l.amount), 0) <> -max(c.stake)`],
  ['Live and disputed matches hold exactly two stakes', sql`
    select c.id from challenges c left join ledger l on l.challenge_id = c.id and l.kind <> 'referral_bonus'
    where c.status in ('accepted','disputed') group by c.id having coalesce(sum(l.amount), 0) <> -2 * max(c.stake)`],
  ['Settled matches pay out the pot minus the fee, to the cent', sql`
    select c.id from challenges c left join ledger l on l.challenge_id = c.id and l.kind <> 'referral_bonus'
    where c.status = 'settled' group by c.id
    having coalesce(sum(l.amount), 0) + max(c.rake) <> 0
        or max(c.rake) <> floor(2 * max(c.stake) * ${RAKE} / 100.0)`],
  ['Cancelled challenges refunded everything', sql`
    select c.id from challenges c left join ledger l on l.challenge_id = c.id and l.kind <> 'referral_bonus'
    where c.status = 'cancelled' group by c.id having coalesce(sum(l.amount), 0) <> 0`],
  ['Winners are always one of the two players', sql`
    select id from challenges where status = 'settled'
      and (opponent_id is null or winner_id is null or winner_id not in (creator_id, opponent_id))`],
  ['Nobody plays themselves', sql`select id from challenges where opponent_id = creator_id`],
  ['Referral reward paid at most once per invited player', sql`
    select u.username from users u join ledger l on l.user_id = u.id and l.kind = 'referral_bonus'
    where u.referred_by is not null and l.challenge_id in (
      select id from challenges where u.id in (creator_id, opponent_id))
    group by u.id having count(*) > 1`],
  ['Proof screenshots come only from the two players', sql`
    select p.id from proofs p join challenges c on c.id = p.challenge_id
    where p.user_id <> c.creator_id and p.user_id is distinct from c.opponent_id`],
  ['Only invited players received a referral flag', sql`
    select username from users where referral_paid and referred_by is null`],
];

let failed = 0;
for (const [name, query] of checks) {
  const rows = await query;
  if (rows.length) {
    failed++;
    console.log(`FAIL  ${name}`);
    console.log('      ', JSON.stringify(rows.slice(0, 5)));
  } else {
    console.log(`ok    ${name}`);
  }
}
const [{ users, matches, credits }] = await sql`
  select (select count(*) from users)::int as users,
         (select count(*) from challenges)::int as matches,
         (select coalesce(sum(balance), 0) from users)::int as credits`;
console.log(`\n${users} players, ${matches} challenges, ${credits.toLocaleString()} credits in wallets`);
await sql.end();
if (failed) { console.log(`\n${failed} check(s) FAILED`); process.exit(1); }
console.log('All checks passed');
