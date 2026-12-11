import { NextResponse, type NextRequest } from 'next/server';

// New visitors land on the waitlist page; signed-in players still get their dashboard at /.
// Only checks that a session cookie exists (no database here). The page itself redirects too,
// for the rare expired cookie. Query strings (utm_*, r=) are kept so attribution still works.
export function proxy(request: NextRequest) {
  if (request.cookies.has('arena_session')) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/waitlist';
  return NextResponse.redirect(url);
}

export const config = { matcher: '/' };
