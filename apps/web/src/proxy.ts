import { NextResponse, type NextRequest } from 'next/server';
import { homeRedirect, protectedRedirect } from './features/auth/redirect';
import { SESSION_COOKIE } from './features/auth/session-cookie';
import { upstreamHeaders, upstreamUrl } from './lib/api-proxy';
import { apiUrl, relaySecret } from './lib/env';

/**
 * Relays /api/* to the API (see lib/api-proxy.ts), sends signed-out
 * visitors of protected pages to the sign-in page, and signed-in visitors
 * of the landing page to their boards.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    return NextResponse.rewrite(upstreamUrl(request.nextUrl, apiUrl()), {
      request: { headers: upstreamHeaders(request.headers, relaySecret()) },
    });
  }
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const target =
    protectedRedirect(pathname, search, hasSession) ??
    homeRedirect(pathname, hasSession);
  return target === null
    ? NextResponse.next()
    : NextResponse.redirect(new URL(target, request.url));
}

export const config = {
  matcher: [
    '/',
    '/api/:path*',
    '/boards',
    '/boards/:path*',
    '/tasks',
    '/account',
  ],
};
