'use server';

import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { sql } from './db';
import { GAMES, US_STATES } from './config';
import { cleanLabel } from './attribution';

export type WaitlistFormState = {
  error?: string;
  values?: { email: string; gamertag: string; state: string; games: string[]; rival: string };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GAMERTAG_RE = /^[A-Za-z0-9_ #]{3,20}$/;
const STATE_CODES = new Set(US_STATES.map(([c]) => c));
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function newCode() {
  return Array.from(randomBytes(7), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export async function joinWaitlist(_prev: WaitlistFormState, form: FormData): Promise<WaitlistFormState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const gamertag = String(form.get('gamertag') ?? '').trim();
  const state = String(form.get('state') ?? '').trim().toUpperCase();
  const games = form.getAll('games').map(String).filter((g) => GAMES.includes(g));
  const ref = String(form.get('ref') ?? '').trim().toLowerCase();
  const rival = String(form.get('rival') ?? '').trim();
  const source = cleanLabel(form.get('source')) ?? (ref ? 'referral' : 'direct');
  const campaign = cleanLabel(form.get('campaign'));
  const values = { email, gamertag, state, games, rival };

  // Bots fill every field, people never see this one.
  if (String(form.get('website') ?? '')) return { values };

  if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'Enter a valid email address.', values };
  if (!GAMERTAG_RE.test(gamertag)) return { error: 'Gamertag must be 3 to 20 letters, numbers, spaces, # or _.', values };
  if (rival && !GAMERTAG_RE.test(rival)) return { error: 'Rival gamertag must be 3 to 20 letters, numbers, spaces, # or _.', values };
  if (!STATE_CODES.has(state)) return { error: 'Pick the state you live in.', values };
  if (form.get('age') !== 'on') return { error: 'You must be 18 or older to join.', values };

  const [existing] = await sql<{ code: string }[]>`select code from waitlist where lower(email) = ${email}`;
  if (existing) redirect(`/waitlist/${existing.code}?already=1`);

  let code = '';
  for (let i = 0; i < 5 && !code; i++) {
    const candidate = newCode();
    const rows = await sql<{ code: string }[]>`
      insert into waitlist (email, gamertag, state, games, rival, code, source, campaign, referred_by)
      values (${email}, ${gamertag}, ${state}, ${games}, ${rival || null}, ${candidate}, ${source}, ${campaign},
              (select id from waitlist where code = ${ref || null}))
      on conflict do nothing
      returning code`;
    if (rows.length) code = rows[0].code;
    else {
      // Either the email was taken a moment ago (double submit) or the code collided.
      const [dupe] = await sql<{ code: string }[]>`select code from waitlist where lower(email) = ${email}`;
      if (dupe) redirect(`/waitlist/${dupe.code}?already=1`);
    }
  }
  if (!code) return { error: 'Something went wrong. Please try again.', values };
  redirect(`/waitlist/${code}?new=1`);
}
