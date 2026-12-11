import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // New visitors land on the waitlist page; signed-in players still get their dashboard at /.
  // Only checks that a session cookie exists (no database here). The page itself redirects too,
  // for the rare expired cookie. Query strings (utm_*, r=) are kept so attribution still works.
  if (pathname === '/') {
    if (request.cookies.has('arena_session')) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = '/waitlist';
    return NextResponse.redirect(url);
  }

  // Addresses with broken percent-encoding (e.g. /u/%E0%A4%A) make Next.js fail while reading the
  // route params, which shows up as a 500. Answer those with a plain 404 before routing (#14).
  try {
    decodeURIComponent(pathname);
  } catch {
    return new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/u/:path*', '/c/:path*', '/waitlist/:path*', '/proof/:path*', '/r/:path*', '/messages/:path*'],
};
