/**
 * Route guard — AR-1: no content is reachable without a session.
 *
 * This checks only for the PRESENCE of a session cookie, not its validity.
 * Middleware runs in the edge runtime where the database driver is unavailable,
 * so full validation happens in the page and action layer via requireAccountId.
 *
 * That split is deliberate and worth being explicit about: middleware is a cheap
 * redirect for the common unauthenticated case, NOT the security boundary. The
 * real boundary is requireAccountId, which every Server Action and protected page
 * calls. A forged cookie gets past middleware and is then rejected there.
 */
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE_NAME = 'planner_session';

const PUBLIC_PATHS = ['/login'];

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);

  if (!isPublic && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (isPublic && hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = '/today';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except Next internals, static assets, and the favicon.
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
