'use server';

import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { suggestWinner, suggestWinnerSafely } from './ai';
import type { TransactionSql } from 'postgres';
import { sql } from './db';
import { createSession, destroySession, requireUser, isAdmin } from './auth';
import { cleanCode, inviteOnly } from './beta';
import { GAMES, MAX_STAKE, PROOF_MAX_BYTES, PROOF_MAX_PER_PLAYER, RAKE_PERCENT, REFERRAL_CREDITS, SIGNUP_CREDITS } from './config';

const USERNAME_RE = /^[A-Za-z0-9_ ]{3,20}$/;

function back(path: string, error: string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}error=${encodeURIComponent(error)}`);
}

function str(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim();
}

/* ---------- Accounts ---------- */

export async function signup(form: FormData) {
  const username = str(form, 'username');
  const password = str(form, 'password');
  const ref = str(form, 'ref');
  const invite = cleanCode(str(form, 'invite'));
  const params = new URLSearchParams();
  if (ref) params.set('ref', ref);
  if (invite) params.set('invite', invite);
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
  redirect('/');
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
  await sql`update users set bio = ${bio}, show_amounts = ${showAmounts} where id = ${me.id}`;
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
  const self = `/challenges/new${to ? `?to=${encodeURIComponent(to)}` : ''}`;

  if (!GAMES.includes(game)) back(self, 'Pick a supported game.');
  if (!Number.isFinite(stake) || stake < 1 || stake > MAX_STAKE) back(self, `Stake must be between 1 and ${MAX_STAKE} credits.`);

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
      insert into challenges (creator_id, invited_id, game, mode, rules, stake)
      values (${me.id}, ${invitedId}, ${game}, ${mode}, ${rules}, ${stake})
      returning id`;
    await tx`update users set balance = balance - ${stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${c.id}, ${-stake}, 'escrow')`;
    return c.id as string;
  });
  if (!id) back(self, 'Not enough credits for that stake.');
  revalidatePath('/');
  redirect(`/c/${id}`);
}

export async function acceptChallenge(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open') return 'This challenge is no longer open.';
    if (c.creator_id === me.id) return "You can't accept your own challenge.";
    if (c.invited_id && c.invited_id !== me.id) return 'This challenge was sent to someone else.';
    const [u] = await tx`select balance from users where id = ${me.id} for update`;
    if (u.balance < c.stake) return 'Not enough credits to match this stake.';
    await tx`update users set balance = balance - ${c.stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${id}, ${-c.stake}, 'escrow')`;
    await tx`update challenges set opponent_id = ${me.id}, status = 'accepted', accepted_at = now() where id = ${id}`;
    return null;
  });
  if (err) back(`/c/${id}`, err);
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

export async function cancelChallenge(form: FormData) {
  const me = await requireUser();
  const id = str(form, 'id');
  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'open' || c.creator_id !== me.id) return 'Only an open challenge you created can be cancelled.';
    await tx`update challenges set status = 'cancelled' where id = ${id}`;
    await tx`update users set balance = balance + ${c.stake} where id = ${me.id}`;
    await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${me.id}, ${id}, ${c.stake}, 'refund')`;
    return null;
  });
  if (err) back(`/c/${id}`, err);
  revalidatePath(`/c/${id}`);
  redirect(`/c/${id}`);
}

type ChallengeLite = { id: string; stake: number; creator_id: string; opponent_id: string };

async function settle(tx: TransactionSql, c: ChallengeLite, winnerId: string) {
  const pot = c.stake * 2;
  const rake = Math.floor((pot * RAKE_PERCENT) / 100);
  const payout = pot - rake;
  await tx`update challenges set status = 'settled', winner_id = ${winnerId}, rake = ${rake}, settled_at = now() where id = ${c.id}`;
  await tx`update users set balance = balance + ${payout} where id = ${winnerId}`;
  await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${winnerId}, ${c.id}, ${payout}, 'payout')`;

  // Referral reward: paid to both sides once the referred player finishes a first match.
  for (const pid of [c.creator_id, c.opponent_id]) {
    const [p] = await tx`select id, referred_by, referral_paid from users where id = ${pid} for update`;
    if (p?.referred_by && !p.referral_paid) {
      await tx`update users set referral_paid = true, balance = balance + ${REFERRAL_CREDITS} where id = ${p.id}`;
      await tx`update users set balance = balance + ${REFERRAL_CREDITS} where id = ${p.referred_by}`;
      await tx`insert into ledger (user_id, challenge_id, amount, kind) values
        (${p.id}, ${c.id}, ${REFERRAL_CREDITS}, 'referral_bonus'),
        (${p.referred_by}, ${c.id}, ${REFERRAL_CREDITS}, 'referral_bonus')`;
    }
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
    await tx`update challenges set ${tx(col)} = ${claimed} where id = ${id}`;
    const otherReport = isCreator ? c.opponent_report : c.creator_report;
    if (otherReport) {
      if (otherReport === claimed) await settle(tx, c as unknown as ChallengeLite, claimed);
      else {
        await tx`update challenges set status = 'disputed' where id = ${id}`;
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
  await sql.begin(async (tx) => {
    const [c] = await tx`select * from challenges where id = ${id} for update`;
    if (!c || c.status !== 'disputed') return;
    if (voidMatch) {
      await tx`update challenges set status = 'cancelled', settled_at = now() where id = ${id}`;
      for (const pid of [c.creator_id, c.opponent_id]) {
        await tx`update users set balance = balance + ${c.stake} where id = ${pid}`;
        await tx`insert into ledger (user_id, challenge_id, amount, kind) values (${pid}, ${id}, ${c.stake}, 'refund')`;
      }
    } else if (winnerId === c.creator_id || winnerId === c.opponent_id) {
      await settle(tx, c as unknown as ChallengeLite, winnerId);
    }
  });
  revalidatePath('/admin');
  redirect('/admin');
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
        select c.game, c.mode, c.rules, c.stake, c.status, c.creator_id, c.opponent_id, cu.username as creator_name, ou.username as opponent_name
        from challenges c join users cu on cu.id = c.creator_id left join users ou on ou.id = c.opponent_id
        where c.id = ${id}`
    : [];
  if (!c || c.status !== 'settled') back(`/c/${id}`, 'You can only rematch a finished match.');
  if (c.creator_id !== me.id && c.opponent_id !== me.id) back(`/c/${id}`, 'Only the two players can start a rematch.');
  const next = new FormData();
  next.set('to', c.creator_id === me.id ? c.opponent_name : c.creator_name);
  next.set('game', c.game);
  next.set('mode', c.mode);
  next.set('rules', c.rules);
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
  let disputed = false;

  const err = await sql.begin(async (tx) => {
    const [c] = await tx`select creator_id, opponent_id, status from challenges where id = ${id} for update`;
    if (!c || (c.creator_id !== me.id && c.opponent_id !== me.id)) return 'Only the two players can add proof.';
    if (c.status !== 'accepted' && c.status !== 'disputed') return 'Proof can only be added while the result is open.';
    const [{ n }] = await tx`select count(*)::int as n from proofs where challenge_id = ${id} and user_id = ${me.id}`;
    if (n >= PROOF_MAX_PER_PLAYER) return `You can add up to ${PROOF_MAX_PER_PLAYER} screenshots per match.`;
    await tx`insert into proofs (challenge_id, user_id, mime, bytes, data) values (${id}, ${me.id}, ${mime}, ${buf.length}, ${buf})`;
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
