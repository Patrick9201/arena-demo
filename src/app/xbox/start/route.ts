import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { XBOX_ENABLED } from '@/lib/config';
import { authorizeUrl } from '@/lib/xbox';
import { callbackUrl } from '../shared';

// Starts Sign in with Xbox. mode=link adds a verified gamertag to the logged-in account; mode=login signs in.
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode') === 'link' ? 'link' : 'login';
  if (!XBOX_ENABLED) return NextResponse.redirect(new URL(`/${mode === 'link' ? 'settings' : 'login'}?error=${encodeURIComponent('Sign in with Xbox is not set up yet.')}`, req.url));
  const state = `${mode}.${randomBytes(24).toString('hex')}`;
  (await cookies()).set('xbox_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
    maxAge: 600,
    path: '/xbox',
  });
  return NextResponse.redirect(authorizeUrl(callbackUrl(req), state));
}
