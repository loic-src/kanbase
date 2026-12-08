import { NextResponse, type NextRequest } from 'next/server';
import { upstreamHeaders, upstreamUrl } from './lib/api-proxy';
import { apiUrl } from './lib/env';

/** Relays /api/* to the API (see lib/api-proxy.ts). */
export function proxy(request: NextRequest) {
  return NextResponse.rewrite(upstreamUrl(request.nextUrl, apiUrl()), {
    request: { headers: upstreamHeaders(request.headers) },
  });
}

export const config = { matcher: '/api/:path*' };
