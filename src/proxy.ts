import { NextResponse, type NextRequest } from 'next/server';

// Addresses with broken percent-encoding (e.g. /u/%E0%A4%A) make Next.js fail while reading the
// route params, which shows up as a 500. Answer those with a plain 404 before routing (#14).
export function proxy(request: NextRequest) {
  try {
    decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/u/:path*', '/c/:path*', '/waitlist/:path*', '/proof/:path*'],
};
