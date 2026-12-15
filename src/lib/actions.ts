'use server';

import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { suggestWinner, suggestWinnerSafely } from './ai';
import type { TransactionSql } from 'postgres';
import { sql } from './db';
import { createSession, destroySession, requireUser, isAdmin } from './auth';
import { cleanCode, inviteOnly } from './beta';
import { CREW_MAX_MEMBERS, CREW_MAX_PER_USER } from './crews';
import { exifTakenAt, type TakenAt } from './exif';
import { ALL_GAMES, MAX_STAKE, MAX_TEAM_SIZE, PROOF_MAX_BYTES, PROOF_MAX_PER_PLAYER, RAKE_PERCENT, REFERRAL_CREDITS, REFERRAL_MAX_PER_DAY, REFERRAL_MIN_MATCHES, REFERRAL_MIN_OPPONENTS, REFERRAL_MIN_STAKE, SIGNUP_CREDITS, STALE_MATCH_HOURS, REPORT_DEADLINE_HOURS, UNREPORTED_REFUND_DAYS, DECISION_NOTE_MAX } from './config';

const USERNAME_RE = /^[A-Za-z0-9_ ]{3,20}$/;

function back(path: string, error: string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}error=${encodeURIComponent(error)}`);
}

function str(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim();
}

/* ---------- Accounts ---------- */

/** Only same-site match and crew links, so a link can't bounce people to another site. */
function safeNext(form: FormData) {
  const next = str(form, 'next');
  return /^\/(c\/[0-9a-f-]{36}|crews\/[A-Z0-9]{6})$/i.test(next) ? next : '/';
}

export async function signup(form: FormData) {
  const username = str(form, 'username');
  const password = str(form, 'password');
  const ref = str(form, 'ref');
  const invite = cleanCode(str(form, 'invite'));
  const params = new URLSearchParams();
  if (ref) params.set('ref', ref);
  if (invite) params.set('invite', invite);
  if (safeNext(form) !== '/') params.set('next', safeNext(form));
  const self = `/signup${params.size ? `?${params}` : ''}`;
  if (!USERNAME_RE.test(username)) back(self, 'Gamertag must be 3 to 20 letters, numbers, spaces or underscores.');
  if (password.length < 8) back(self, 'Password must be at least 8 characters.');
  if (form.get('age') !== 'on') back(self, 'You must confirm you are 18 or older.');

  const taken = await sql`select 1 from users where lower(username) = lower(${username})`;
  if (taken.length) back(self, 'That gamertag is already taken.');
  if (!invite && (await inviteOnly())) back(self, 'Rematchr is invite-only right now. Enter your invite code.');
  if (invite) {
    const [i] = await sql`select used_by from beta_invites where code = ${invite}`;
    if (!i) back(self, 'That invite code is not valid.');
    if (i.used_by) back(self, 'That invite code has already been used.');
  }

  const hash = await bcrypt.hash(password, 10);
  const CODE_TAKEN = 'invite-code-taken';
  const userId = await sql.begin(async (tx) => {
    const referrer = ref
      ? (await tx`select id from users where lower(username) = lower(${ref})`)[0]
      : undefined;
    const [u] = await tx`
      insert into users (username, password_hash, balance, referred_by)
      values (${username}, ${hash}, ${SIGNUP_CREDITS}, ${referrer?.id ?? null})
      returning id`;
    if (invite) {
      // Claim the code in the same transaction, so two people can't use one code.
      const claimed = await tx`update beta_invites set used_by = ${u.id}, used_at = now()
        where code = ${invite} and used_by is null returning code`;
      if (!claimed.length) throw new Error(CODE_TAKEN); // rolls back the new account too
    }
    await tx`insert into ledger (user_id, amount, kind) values (${u.id}, ${SIGNUP_CREDITS}, 'signup_bonus')`;
    if (referrer) {
      await tx`insert into follows (follower_id, followee_id) values (${u.id}, ${referrer.id}), (${referrer.id}, ${u.id}) on conflict do nothing`;
    }
    return u.id as string;
  }).catch((e: unknown) => {
    if (e instanceof Error && e.message === CODE_TAKEN) return null;
    throw e;
  });
  if (!userId) back(self, 'That invite code has already been used.');
  await createSession(userId);
  redirect(safeNext(form));
}

export async function login(form: FormData) {
  const username = str(form, 'username');
  const password = str(form, 'password');
  const [u] = await sql`select id, password_hash from users where lower(username) = lower(${username})`;
  if (!u || !(await bcrypt.compare(password, u.password_hash))) back('/login', 'Wrong gamertag or password.');
  await createSession(u.id);
  redirect('/');
}

export async function logout() {
  await destroySession();
  redirect('/waitlist');
}

export async function updateSettings(form: FormData) {
  const me = await requireUser();
  const bio = str(form, 'bio').slice(0, 280);
  const showAmounts = form.get('show_amounts') === 'on';
  const isPrivate = form.get('is_private') === 'on';
  await sql`update users set bio = ${bio}, show_amounts = ${showAmounts}, is_private = ${isPrivate} where id = ${me.id}`;
  revalidatePath('/', 'layout');
  redirect(`/u/${encodeURIComponent(me.username)}`);
}

/* ---------- Social ---------- */

export async function toggleFollow(form: FormData) {
  const me = await requireUser();
  const targetId = str(form, 'user_id');
  const raw = str(form, 'back');
  const backPath = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
  if (targetId && targetId !== me.id) {
    const del = await sql`delete from follows where follower_id = ${me.id} and followee_id = ${targetId} returning 1`;
    if (!del.length) {
      await sql`insert into follows (follower_id, followee_id) values (${me.id}, ${targetId}) on conflict do nothing`;
    }
  }
  revalidatePath(backPath);
  redirect(backPath);
}

/* ---------- Challenges ---------- */

export async function createChallenge(form: FormData) {
  const me = await requireUser();
  const game = str(form, 'game');
  const mode = str(form, 'mode').slice(0, 60);
  const rules = str(form, 'rules').slice(0, 500);
  const stake = Math.floor(Number(form.get('stake')));
  const to = str(form, 'to');
  const teamSize = Math.floor(Number(form.get('team_size') || 1));
  const self = `/challenges/new${to ? `?to=${encodeURIComponent(to)}` : ''}`;

  if (!ALL_GAMES.includes(game)) back(self, 'Pick a game from the list.');
  if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > MAX_TEAM_SIZE) back(self, `Team size must be 1v1 up to ${MAX_TEAM_SIZE}v${MAX_TEAM_SIZE}.`);
  if (!Number.isFinite(stake) || stake < 1 || stake > MAX_STAKE) back(self, `Entry must be between 1 and ${MAX_STAKE} credits.`);

  let invitedId: string | null = null;
  if (to) {
    const [u] = await sql`select id from users where lower(username) = lower(${to})`;
    if (!u) back(self, 'That player does not exist.');
    if (u.id === me.id) back(self, "You can't challenge yourself.");
    invitedId = u.id;
  }

  const id = await sql.begin(async (tx) => {
    const [u] = await tx`select balance from users where id = ${me.id} for update`;
    if (u.balance < stake) return null;
    const [c] = await tx`
      insert into challenges (creator_id, invited_id, game, mode, rules, stake, team_size)
      values (${me.id}, ${invitedId}, ${game}, ${mode}, ${rules}, ${stake}, ${teamSize})
      returning id`;
    await tx`insert into match_players (challenge_id, user_id, team) values (${c.id}, ${me.id}, 'A')`;
    await tx`update users set balance = balance - ${stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${c.id}, ${-stake}, 'escrow')`;
    return c.id as string;
  });
  if (!id) back(self, 'Not enough credits for that entry.');
  revalidatePath('/');
  redirect(`/c/${id}`);
}

/** 1v1: take the other side. Team match: join team B (the default) or team A. */
export async function acceptChallenge(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const want = str(form, 'team') === 'A' ? 'A' : 'B';
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open') return 'This challenge is no longer open.';
    if (c.team_size === 1 && c.creator_id === me.id) return "You can't accept your own challenge.";
    const roster = await tx`select user_id, team from match_players where challenge_id = ${id}`;
    if (roster.some((r) => r.user_id === me.id)) return 'You are already in this match.';
    const team = c.team_size === 1 ? 'B' : want;
    const onTeam = roster.filter((r) => r.team === team).length;
    if (onTeam >= c.team_size) return `Team ${team} is full.`;
    // An invite names the other captain: they take the first spot on team B.
    if (team === 'B' && !c.opponent_id && c.invited_id && c.invited_id !== me.id) return 'This challenge was sent to someone else.';
    const [u] = await tx`select balance from users where id = ${me.id} for update`;
    if (u.balance < c.stake) return 'Not enough credits for this entry.';
    await tx`update users set balance = balance - ${c.stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${id}, ${-c.stake}, 'escrow')`;
    await tx`insert into match_players (challenge_id, user_id, team) values (${id}, ${me.id}, ${team})`;
    if (team === 'B' && !c.opponent_id) await tx`update challenges set opponent_id = ${me.id} where id = ${id}`;
    if (roster.length + 1 === c.team_size * 2) await tx`update challenges set status = 'accepted', accepted_at = now() where id = ${id}`;
    return null;
  });
  if (err) back(`/c/${id}`, err);
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

/** Team match, before it fills: a player (not team A's captain) can drop out and get their stake back. */
export async function leaveChallenge(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open') return 'You can only leave before the match fills.';
    if (c.creator_id === me.id) return 'You made this challenge. Cancel it instead.';
    const [p] = await tx`delete from match_players where challenge_id = ${id} and user_id = ${me.id} returning team`;
    if (!p) return 'You are not in this match.';
    await tx`update users set balance = balance + ${c.stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${id}, ${c.stake}, 'refund')`;
    if (c.opponent_id === me.id) {
      // Team B's next player (if any) becomes captain.
      const [next] = await tx`select user_id from match_players where challenge_id = ${id} and team = 'B' order by joined_at limit 1`;
      await tx`update challenges set opponent_id = ${next?.user_id ?? null} where id = ${id}`;
    }
    return null;
  });
  if (err) back(`/c/${id}`, err);
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

/** Give every player in a match their stake back. */
async function refundAll(tx: TransactionSql, id: string, stake: number) {
  const roster = await tx`select user_id from match_players where challenge_id = ${id}`;
  for (const r of roster) {
    await tx`update users set balance = balance + ${stake} where id = ${r.user_id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${r.user_id}, ${id}, ${stake}, 'refund')`;
  }
}

/** Counter-offer: the invited player of a 1v1 challenge proposes their own entry, mode or rules. In one
 * transaction the original challenge is cancelled and refunded to its creator, and a new challenge with
 * the new terms goes back to the creator, with the counter-offering player's entry locked. The creator
 * accepts it like any challenge, or ignores it and the counter-offering player can cancel it. */
export async function counterOffer(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const mode = str(form, 'mode').slice(0, 60);
  const rules = str(form, 'rules').slice(0, 500);
  const stake = Math.floor(Number(form.get('stake')));
  const self = `/c/${id}`;
  if (!Number.isFinite(stake) || stake < 1 || stake > MAX_STAKE) back(self, `Entry must be between 1 and ${MAX_STAKE} credits.`);
  const res = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open' || c.invited_id !== me.id || c.opponent_id || c.team_size !== 1) return { err: 'Only the invited player can counter an open 1v1 challenge.' };
    const [u] = await tx`select balance from users where id = ${me.id} for update`;
    if (u.balance < stake) return { err: 'Not enough credits for that entry.' };
    await tx`update challenges set status = 'cancelled' where id = ${id}`;
    await refundAll(tx, id, c.stake);
    const [n] = await tx`
      insert into challenges (creator_id, invited_id, game, mode, rules, stake, team_size, counter_of)
      values (${me.id}, ${c.creator_id}, ${c.game}, ${mode}, ${rules}, ${stake}, 1, ${id})
      returning id`;
    await tx`insert into match_players (challenge_id, user_id, team) values (${n.id}, ${me.id}, 'A')`;
    await tx`update users set balance = balance - ${stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${n.id}, ${-stake}, 'escrow')`;
    return { next: n.id as string };
  });
  if ('err' in res) back(self, res.err!);
  revalidatePath('/');
  redirect(`/c/${res.next}`);
}

export async function cancelChallenge(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open' || c.creator_id !== me.id) return 'Only an open challenge you created can be cancelled.';
    await tx`update challenges set status = 'cancelled' where id = ${id}`;
    await refundAll(tx, id, c.stake);
    return null;
  });
  if (err) back(`/c/${id}`, err);
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

type ChallengeLite = { id: string; stake: number; team_size: number; creator_id: string; opponent_id: string };

/** Winning team splits the pot minus the fee evenly; any leftover credit from rounding goes to the fee. */
async function settle(tx: TransactionSql, c: ChallengeLite, winnerCaptainId: string) {
  const team = winnerCaptainId === c.creator_id ? 'A' : 'B';
  const size = c.team_size || 1;
  const pot = c.stake * size * 2;
  const each = Math.floor((pot - Math.floor((pot * RAKE_PERCENT) / 100)) / size);
  const rake = pot - each * size;
  await tx`update challenges set status = 'settled', winner_id = ${winnerCaptainId}, winning_team = ${team},
    rake = ${rake}, settled_at = now() where id = ${c.id}`;
  const roster = await tx`select user_id, team from match_players where challenge_id = ${c.id}`;
  for (const r of roster.filter((r) => r.team === team)) {
    await tx`update users set balance = balance + ${each} where id = ${r.user_id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${r.user_id}, ${c.id}, ${each}, 'payout')`;
  }

  // Referral reward: paid to both sides once the referred player has really started playing.
  // Anti-farming (#12): the player needs REFERRAL_MIN_MATCHES finished matches of at least REFERRAL_MIN_STAKE
  // credits against REFERRAL_MIN_OPPONENTS different opponents. Matches the inviter played in, and opponents
  // the same inviter brought in, don't count. An inviter earns at most REFERRAL_MAX_PER_DAY rewards in 24 hours.
  // Until all of that holds, the reward waits.
  if (c.stake >= REFERRAL_MIN_STAKE) {
    for (const { user_id: pid } of roster) {
      const [p] = await tx`select id, referred_by, referral_paid from users where id = ${pid} for update`;
      if (!p?.referred_by || p.referral_paid) continue;
      const inviter = p.referred_by;
      const [q] = await tx`
        select count(distinct c2.id)::int as matches, count(distinct op.user_id)::int as opponents
        from match_players me
        join challenges c2 on c2.id = me.challenge_id and c2.status = 'settled' and c2.stake >= ${REFERRAL_MIN_STAKE}
        join match_players op on op.challenge_id = c2.id and op.team <> me.team
        join users ou on ou.id = op.user_id
        where me.user_id = ${pid} and op.user_id <> ${inviter} and ou.referred_by is distinct from ${inviter}
          and not exists (select 1 from match_players x where x.challenge_id = c2.id and x.user_id = ${inviter})`;
      if (q.matches < REFERRAL_MIN_MATCHES || q.opponents < REFERRAL_MIN_OPPONENTS) continue;
      const [{ n }] = await tx`select count(*)::int as n from users
        where referred_by = ${inviter} and referral_paid
          and id in (select user_id from ledger where kind = 'referral_bonus' and created_at > now() - interval '24 hours')`;
      if (n >= REFERRAL_MAX_PER_DAY) continue;
      await tx`update users set referral_paid = true, balance = balance + ${REFERRAL_CREDITS} where id = ${p.id}`;
      await tx`update users set balance = balance + ${REFERRAL_CREDITS} where id = ${inviter}`;
      await tx`insert into ledger (user_id, challenge_id, amount, kind) values
        (${p.id}, ${c.id}, ${REFERRAL_CREDITS}, 'referral_bonus'),
        (${inviter}, ${c.id}, ${REFERRAL_CREDITS}, 'referral_bonus')`;
    }
  }
}

/** Team matches: every player votes for the team they say won. A team's result counts once a strict
 *  majority of that team agrees. A team whose majority says it lost concedes and the match settles.
 *  When both teams' majorities name the same winner it settles; if they name different winners it goes
 *  to dispute. One player (or one alt account) can't throw or steal a match on their own. */
async function teamVote(
  tx: TransactionSql,
  c: ChallengeLite & { creator_report: string | null; opponent_report: string | null },
  userId: string,
  outcome: 'won' | 'lost',
): Promise<'ok' | 'disputed' | string> {
  const [mine] = await tx`select team from match_players where challenge_id = ${c.id} and user_id = ${userId}`;
  if (!mine) return 'Only players in this match can report.';
  const myTeam = mine.team as 'A' | 'B';
  const pick = outcome === 'won' ? myTeam : myTeam === 'A' ? 'B' : 'A';
  await tx`update match_players set report = ${pick} where challenge_id = ${c.id} and user_id = ${userId}`;
  await tx`update challenges set first_report_at = coalesce(first_report_at, now()) where id = ${c.id}`;
  const rows = await tx`select team, report from match_players where challenge_id = ${c.id}`;
  const need = Math.floor(c.team_size / 2) + 1;
  const decided = (t: 'A' | 'B'): 'A' | 'B' | null => {
    for (const w of ['A', 'B'] as const) if (rows.filter((r) => r.team === t && r.report === w).length >= need) return w;
    return null;
  };
  const a = decided('A');
  const b = decided('B');
  const captainOf = (t: 'A' | 'B') => (t === 'A' ? c.creator_id : c.opponent_id!);
  // Keep the captain-level report columns in step so the dispute view shows what each team claims.
  await tx`update challenges set creator_report = ${a ? captainOf(a) : null}, opponent_report = ${b ? captainOf(b) : null} where id = ${c.id}`;
  // A team that concedes settles the match, unless the other team conceded too (that's a dispute).
  if ((a === 'B' || b === 'A') && !(a === 'B' && b === 'A')) {
    await settle(tx, c, captainOf(a === 'B' ? 'B' : 'A'));
    return 'ok';
  }
  if (a && b) {
    if (a === b) await settle(tx, c, captainOf(a));
    else {
      await tx`update challenges set status = 'disputed', disputed_at = coalesce(disputed_at, now()) where id = ${c.id}`;
      return 'disputed';
    }
  }
  return 'ok';
}

/** Which team a team's strict majority says won, or null if that team hasn't decided. */
function teamDecision(rows: { team: string; report: string | null }[], t: 'A' | 'B', size: number): 'A' | 'B' | null {
  const need = Math.floor(size / 2) + 1;
  for (const w of ['A', 'B'] as const) if (rows.filter((r) => r.team === t && r.report === w).length >= need) return w;
  return null;
}

/**
 * Deadlines, so credits never stay locked. Runs lazily when a match or the home page loads.
 * - One side reported and the other stayed silent for REPORT_DEADLINE_HOURS: the reported result stands,
 *   and the silent side is recorded as a no-show (counts against Fair Play).
 * - Nobody reported for UNREPORTED_REFUND_DAYS (and no admin decided): cancel and refund everyone.
 * Rules only; anyone loading a page just applies them. Every credit move writes a ledger row.
 */
export async function settleOverdue(matchId?: string) {
  const due = await sql<{ id: string }[]>`
    select id from challenges where status = 'accepted'
      and (first_report_at < now() - make_interval(hours => ${REPORT_DEADLINE_HOURS})
        or accepted_at < now() - make_interval(days => ${UNREPORTED_REFUND_DAYS}))
      ${matchId ? sql`and id = ${matchId}` : sql``}
    limit 20`;
  for (const { id } of due) {
    await sql.begin(async (tx) => {
      const [c] = await tx`select *,
        coalesce(first_report_at < now() - make_interval(hours => ${REPORT_DEADLINE_HOURS}), false) as report_due,
        accepted_at < now() - make_interval(days => ${UNREPORTED_REFUND_DAYS}) as refund_due
        from challenges where id = ${id} for update`;
      if (!c || c.status !== 'accepted') return;
      if (c.report_due) {
        let winner: string | null = null;
        let silent: 'A' | 'B' | null = null;
        if (c.team_size > 1) {
          const rows = await tx<{ team: string; report: string | null }[]>`select team, report from match_players where challenge_id = ${id}`;
          const a = teamDecision(rows, 'A', c.team_size);
          const b = teamDecision(rows, 'B', c.team_size);
          if (a && !rows.some((r) => r.team === 'B' && r.report)) [winner, silent] = [a === 'A' ? c.creator_id : c.opponent_id, 'B'];
          if (b && !rows.some((r) => r.team === 'A' && r.report)) [winner, silent] = [b === 'A' ? c.creator_id : c.opponent_id, 'A'];
        } else if (!!c.creator_report !== !!c.opponent_report) {
          winner = c.creator_report ?? c.opponent_report;
          silent = c.creator_report ? 'B' : 'A';
        }
        if (winner && silent) {
          await settle(tx, c as unknown as ChallengeLite, winner);
          await tx`update challenges set no_show_team = ${silent} where id = ${id}`;
          return;
        }
      }
      // Split or partial team votes past the deadline wait for an admin, up to the refund date.
      if (c.refund_due) {
        await refundAll(tx, id, c.stake);
        await tx`update challenges set status = 'cancelled', settled_at = now() where id = ${id}`;
      }
    });
  }
}

export async function reportResult(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const outcome = str(form, 'outcome'); // 'won' | 'lost'
  let disputed = false;
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'accepted') return 'This match is not waiting for results.';
    if (outcome !== 'won' && outcome !== 'lost') return 'Pick won or lost.';
    if (c.team_size > 1) {
      const r = await teamVote(tx, c as unknown as ChallengeLite & { creator_report: string | null; opponent_report: string | null }, me.id, outcome);
      if (r === 'disputed') disputed = true;
      return r === 'disputed' || r === 'ok' ? null : r;
    }
    const isCreator = c.creator_id === me.id;
    const isOpponent = c.opponent_id === me.id;
    if (!isCreator && !isOpponent) return 'Only the two players can report.';
    const other = isCreator ? c.opponent_id : c.creator_id;
    const claimed = outcome === 'won' ? me.id : other;

    // Admitting a loss settles immediately.
    if (outcome === 'lost') {
      await settle(tx, c as unknown as ChallengeLite, other);
      return null;
    }
    const col = isCreator ? 'creator_report' : 'opponent_report';
    await tx`update challenges set ${tx(col)} = ${claimed}, first_report_at = coalesce(first_report_at, now()) where id = ${id}`;
    const otherReport = isCreator ? c.opponent_report : c.creator_report;
    if (otherReport) {
      if (otherReport === claimed) await settle(tx, c as unknown as ChallengeLite, claimed);
      else {
        await tx`update challenges set status = 'disputed', disputed_at = coalesce(disputed_at, now()) where id = ${id}`;
        disputed = true;
      }
    }
    return null;
  });
  if (err) back(`/c/${id}`, err);
  if (disputed) after(() => suggestWinnerSafely(id));
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

export async function resolveDispute(form: FormData) {
  const me = await requireUser();
  if (!isAdmin(me)) back('/', 'Admins only.');
  const id = str(form, 'id');
  const winnerId = str(form, 'winner_id');
  const voidMatch = form.get('void') === '1';
  const reason = String(form.get('reason') ?? '').trim().slice(0, DECISION_NOTE_MAX);
  await sql.begin(async (tx) => {
    const [c] = await tx`select *, (accepted_at < now() - make_interval(hours => ${STALE_MATCH_HOURS})) as stale
      from challenges where id = ${id} for update`;
    // Disputes, and matches stuck with no result past STALE_MATCH_HOURS (#50).
    if (!c || !(c.status === 'disputed' || (c.status === 'accepted' && c.stale))) return;
    if (voidMatch) {
      await tx`update challenges set status = 'cancelled', settled_at = now() where id = ${id}`;
      await refundAll(tx, id, c.stake);
    } else if (winnerId === c.creator_id || winnerId === c.opponent_id) {
      await settle(tx, c as unknown as ChallengeLite, winnerId);
    } else return;
    const note = reason || (voidMatch ? 'An admin reviewed the match and voided it. Entries were returned.' : 'An admin reviewed the reports and proof.');
    await tx`update challenges set decision_note = ${note}, reviewed_at = coalesce(reviewed_at, now()) where id = ${id}`;
  });
  revalidatePath(`/c/${id}`);
  revalidatePath('/admin');
  redirect('/admin');
}

/** Admin takes a dispute: players see "Under review" on the match. Moves no credits. */
export async function startReview(form: FormData) {
  const me = await requireUser();
  if (!isAdmin(me)) back('/', 'Admins only.');
  const id = str(form, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) back('/admin', 'Match not found.');
  await sql`update challenges set reviewed_at = coalesce(reviewed_at, now()) where id = ${id} and status in ('disputed','accepted')`;
  revalidatePath('/admin');
  revalidatePath(`/c/${id}`);
  redirect('/admin');
}

/** #50: no result STALE_MATCH_HOURS after the match started (someone never reported or never voted).
 *  Any player in the match can send it to an admin, who picks a winner or voids and refunds everyone. */
export async function escalateMatch(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) back('/', 'Match not found.');
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select status, (accepted_at < now() - make_interval(hours => ${STALE_MATCH_HOURS})) as stale
      from challenges where id = ${id} for update`;
    if (!c || c.status !== 'accepted') return 'This match is not waiting for results.';
    const [mine] = await tx`select 1 from match_players where challenge_id = ${id} and user_id = ${me.id}`;
    if (!mine) return 'Only players in this match can do that.';
    if (!c.stale) return `You can send a match to an admin ${STALE_MATCH_HOURS} hours after it starts.`;
    await tx`update challenges set status = 'disputed', disputed_at = coalesce(disputed_at, now()) where id = ${id}`;
    return null;
  });
  if (err) back(`/c/${id}`, err);
  after(() => suggestWinnerSafely(id));
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

/* ---------- Rematch ---------- */

/** One tap "run it back": a new challenge to the same opponent with the same game, mode and rules,
 *  at the same or double the credits. Goes through createChallenge so escrow and ledger rules stay in one place. */
export async function rematch(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const double = form.get('double') === '1';
  const [c] = /^[0-9a-f-]{36}$/i.test(id)
    ? await sql`
        select c.game, c.mode, c.rules, c.stake, c.team_size, c.status, c.creator_id, c.opponent_id, cu.username as creator_name, ou.username as opponent_name
        from challenges c join users cu on cu.id = c.creator_id left join users ou on ou.id = c.opponent_id
        where c.id = ${id}`
    : [];
  if (!c || c.status !== 'settled') back(`/c/${id}`, 'You can only rematch a finished match.');
  if (c.creator_id !== me.id && c.opponent_id !== me.id) back(`/c/${id}`, c.team_size > 1 ? 'Only a team captain can start a rematch.' : 'Only the two players can start a rematch.');
  const next = new FormData();
  next.set('to', c.creator_id === me.id ? c.opponent_name : c.creator_name);
  next.set('game', c.game);
  next.set('mode', c.mode);
  next.set('rules', c.rules);
  next.set('team_size', String(c.team_size));
  next.set('stake', String(Math.min(MAX_STAKE, double ? c.stake * 2 : c.stake)));
  return createChallenge(next);
}

/* ---------- Match proof ---------- */

/** Detect the real image type from the file's first bytes; never trust the browser's label. */
function imageType(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** The browser's EXIF read of the original photo (sent only when it shrank the file). A hint for admins. */
function takenHint(iso: string, tzKnown: boolean): TakenAt | null {
  if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(iso)) return null;
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) || at.getUTCFullYear() < 2000 ? null : { at, tzKnown };
}

export async function uploadProof(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const file = form.get('proof');
  const self = `/c/${id}`;
  if (!(file instanceof File) || file.size === 0) back(self, 'Choose a screenshot to upload.');
  if (file.size > PROOF_MAX_BYTES) back(self, 'That image is too big. Keep it under 3 MB.');
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = imageType(buf);
  if (!mime) back(self, 'Proof must be a JPG, PNG or WebP image.');
  const sha256 = createHash('sha256').update(buf).digest('hex');
  // EXIF from the stored bytes; if the browser shrank the photo (dropping EXIF), use its read of the original.
  const taken = exifTakenAt(buf) ?? takenHint(str(form, 'taken_at'), str(form, 'taken_tz') === '1');
  let disputed = false;

  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select creator_id, opponent_id, status from challenges where id = ${id} for update`;
    const [inMatch] = c ? await tx`select 1 from match_players where challenge_id = ${id} and user_id = ${me.id}` : [];
    if (!c || !inMatch) return 'Only players in this match can add proof.';
    if (c.status !== 'accepted' && c.status !== 'disputed') return 'Proof can only be added while the result is open.';
    const [{ n }] = await tx`select count(*)::int as n from proofs where challenge_id = ${id} and user_id = ${me.id}`;
    if (n >= PROOF_MAX_PER_PLAYER) return `You can add up to ${PROOF_MAX_PER_PLAYER} screenshots per match.`;
    await tx`insert into proofs (challenge_id, user_id, mime, bytes, data, sha256, taken_at, taken_tz)
      values (${id}, ${me.id}, ${mime}, ${buf.length}, ${buf}, ${sha256}, ${taken?.at ?? null}, ${taken ? taken.tzKnown : null})`;
    disputed = c.status === 'disputed';
    return null;
  });
  if (err) back(self, err);
  if (disputed) after(() => suggestWinnerSafely(id));
  revalidatePath(self);
  redirect(self);
}

/** Admin asks the AI to (re)read a dispute's screenshots now. Suggestion only; it never moves credits. */
export async function aiSuggest(form: FormData) {
  const me = await requireUser();
  if (!isAdmin(me)) back('/', 'Admins only.');
  const id = str(form, 'id');
  const [c] = await sql`select status from challenges where id = ${id}`;
  if (!c || c.status !== 'disputed') back('/admin', 'That match is not in dispute.');
  let ok = false;
  try {
    ok = await suggestWinner(id);
  } catch (e) {
    console.error('AI winner suggestion failed', id, e instanceof Error ? e.message : e);
    back('/admin', 'The AI check failed. Try again in a minute.');
  }
  if (!ok) back('/admin', 'Nothing for the AI to read yet: no screenshots, or AI is not set up.');
  revalidatePath('/admin');
  redirect('/admin');
}

/* ---------- Xbox ---------- */

export async function unlinkXbox() {
  const me = await requireUser();
  await sql`update users set xbox_xuid = null, xbox_gamertag = null, xbox_verified_at = null where id = ${me.id}`;
  revalidatePath('/', 'layout');
  redirect('/settings');
}

/* ---------- Crews ---------- */

const CREW_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function createCrew(form: FormData) {
  const me = await requireUser();
  const name = str(form, 'name').replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 30) back('/crews', 'Crew name must be 2 to 30 characters.');
  const [{ n }] = await sql`select count(*)::int as n from crew_members where user_id = ${me.id}`;
  if (n >= CREW_MAX_PER_USER) back('/crews', `You can be in up to ${CREW_MAX_PER_USER} crews.`);
  const bytes = randomBytes(6);
  const code = Array.from(bytes, (b) => CREW_CODE_CHARS[b % CREW_CODE_CHARS.length]).join('');
  await sql.begin(async (tx) => {
    const [c] = await tx`insert into crews (name, code, owner_id) values (${name}, ${code}, ${me.id}) returning id`;
    await tx`insert into crew_members (crew_id, user_id) values (${c.id}, ${me.id})`;
  });
  redirect(`/crews/${code}`);
}

export async function joinCrew(form: FormData) {
  const me = await requireUser();
  const code = str(form, 'code');
  const self = `/crews/${code}`;
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select id from crews where code = ${code} for update`;
    if (!c) return 'That crew link is not valid.';
    const [{ n }] = await tx`select count(*)::int as n from crew_members where crew_id = ${c.id}`;
    if (n >= CREW_MAX_MEMBERS) return `This crew is full (${CREW_MAX_MEMBERS} players).`;
    const [{ mine }] = await tx`select count(*)::int as mine from crew_members where user_id = ${me.id}`;
    if (mine >= CREW_MAX_PER_USER) return `You can be in up to ${CREW_MAX_PER_USER} crews.`;
    await tx`insert into crew_members (crew_id, user_id) values (${c.id}, ${me.id}) on conflict do nothing`;
    return null;
  });
  if (err) back(self, err);
  revalidatePath(self);
  redirect(self);
}

export async function leaveCrew(form: FormData) {
  const me = await requireUser();
  const code = str(form, 'code');
  await sql`delete from crew_members where user_id = ${me.id} and crew_id = (select id from crews where code = ${code})`;
  redirect('/crews');
}

/* ---------- Promo codes ---------- */

const PROMO_RE = /^[A-Z0-9]{3,20}$/;

/** A player redeems a promo code once. Credits go through the ledger like every other credit move. */
export async function redeemPromo(form: FormData) {
  const me = await requireUser();
  const code = str(form, 'code').toUpperCase();
  if (!PROMO_RE.test(code)) back('/wallet', 'That promo code is not valid.');
  let credits = 0;
  const err = await sql.begin(async (tx) => {
    const [p] = await tx`select credits, max_uses, uses, expires_at < now() as expired from promo_codes where code = ${code} for update`;
    if (!p) return 'That promo code is not valid.';
    if (p.expired) return 'That promo code has expired.';
    if (p.uses >= p.max_uses) return 'That promo code has been used up.';
    const got = await tx`insert into promo_redemptions (code, user_id) values (${code}, ${me.id}) on conflict do nothing returning code`;
    if (!got.length) return 'You already used that promo code.';
    await tx`update promo_codes set uses = uses + 1 where code = ${code}`;
    await tx`update users set balance = balance + ${p.credits} where id = ${me.id}`;
    await tx`insert into ledger (user_id, amount, kind) values (${me.id}, ${p.credits}, 'promo')`;
    credits = p.credits;
    return null;
  });
  if (err) back('/wallet', err);
  revalidatePath('/wallet');
  redirect(`/wallet?added=${credits}`);
}

export async function createPromo(form: FormData) {
  const me = await requireUser();
  if (!isAdmin(me)) back('/', 'Admins only.');
  const code = str(form, 'code').toUpperCase();
  const credits = Number(str(form, 'credits'));
  const maxUses = Number(str(form, 'max_uses'));
  const days = Number(str(form, 'days') || '0');
  const self = '/admin/promos';
  if (!PROMO_RE.test(code)) back(self, 'Code must be 3 to 20 letters or numbers.');
  if (!Number.isInteger(credits) || credits < 1 || credits > 1000) back(self, 'Credits must be 1 to 1,000.');
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) back(self, 'Max uses must be 1 to 100,000.');
  if (!Number.isInteger(days) || days < 0 || days > 365) back(self, 'Days must be 0 (no end) to 365.');
  const made = await sql`insert into promo_codes (code, credits, max_uses, expires_at)
    values (${code}, ${credits}, ${maxUses}, ${days ? sql`now() + make_interval(days => ${days})` : null})
    on conflict do nothing returning code`;
  if (!made.length) back(self, 'That code already exists.');
  revalidatePath(self);
  redirect(self);
}
