import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { createSession, currentUser } from '@/lib/auth';
import { identityFromCode, XboxError } from '@/lib/xbox';
import { callbackUrl } from '../shared';

function go(req: NextRequest, path: string, params: Record<string, string> = {}) {
  const url = new URL(path, req.url);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url);
}

export async function GET(req: NextRequest) {
  const store = await cookies();
  const expected = store.get('xbox_state')?.value;
  store.delete({ name: 'xbox_state', path: '/xbox' });
  const state = req.nextUrl.searchParams.get('state') ?? '';
  const code = req.nextUrl.searchParams.get('code');
  const mode = expected?.startsWith('link.') ? 'link' : 'login';
  const home = mode === 'link' ? '/settings' : '/login';

  if (!expected || state !== expected) return go(req, home, { error: 'That Xbox sign-in expired. Please try again.' });
  if (!code) return go(req, home, { error: 'Xbox sign-in was cancelled.' });

  let id;
  try {
    id = await identityFromCode(code, callbackUrl(req));
  } catch (e) {
    if (!(e instanceof XboxError)) console.error('Xbox sign-in failed', e);
    return go(req, home, { error: e instanceof XboxError ? e.message : 'Xbox sign-in failed. Please try again.' });
  }

  if (mode === 'link') {
    const me = await currentUser();
    if (!me) return go(req, '/login', { error: 'Log in first, then verify your Xbox account.' });
    const [other] = await sql`select username from users where xbox_xuid = ${id.xuid} and id <> ${me.id}`;
    if (other) return go(req, '/settings', { error: `Xbox gamertag ${id.gamertag} is already verified on another account.` });
    await sql`update users set xbox_xuid = ${id.xuid}, xbox_gamertag = ${id.gamertag}, xbox_verified_at = now() where id = ${me.id}`;
    return go(req, '/settings', { xbox: 'linked' });
  }

  const [u] = await sql`select id from users where xbox_xuid = ${id.xuid}`;
  if (u) {
    await sql`update users set xbox_gamertag = ${id.gamertag} where id = ${u.id}`; // keep gamertag changes in sync
    await createSession(u.id);
    return go(req, '/');
  }
  return go(req, '/signup', {
    gamertag: id.gamertag,
    error: `No account is linked to Xbox gamertag ${id.gamertag} yet. Sign up, then verify Xbox in Settings.`,
  });
}
