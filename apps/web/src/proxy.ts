import { NextResponse, type NextRequest } from 'next/server';
import { protectedRedirect } from './features/auth/redirect';
import { upstreamHeaders, upstreamUrl } from './lib/api-proxy';
import { apiUrl } from './lib/env';

/** The API's session cookie (httpOnly: only its presence is visible here). */
const SESSION_COOKIE = 'access_token';

/**
 * Relays /api/* to the API (see lib/api-proxy.ts), and sends signed-out
 * visitors of protected pages to the sign-in page.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    return NextResponse.rewrite(upstreamUrl(request.nextUrl, apiUrl()), {
      request: { headers: upstreamHeaders(request.headers) },
    });
  }
  const target = protectedRedirect(
    pathname,
    search,
    request.cookies.has(SESSION_COOKIE),
  );
  return target === null
    ? NextResponse.next()
    : NextResponse.redirect(new URL(target, request.url));
}

export const config = { matcher: ['/api/:path*', '/boards', '/boards/:path*'] };
