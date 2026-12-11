import type { NextRequest } from 'next/server';

/** The redirect URI registered with Microsoft. APP_URL pins it in production (e.g. https://arena.example.com). */
export function callbackUrl(req: NextRequest) {
  const base = process.env.APP_URL || req.nextUrl.origin;
  return new URL('/xbox/callback', base).toString();
}
