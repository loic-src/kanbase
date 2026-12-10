/**
 * The /api/* relay: the browser only talks to the web app's origin (so the
 * session cookie is first-party), and proxy.ts forwards to the API.
 */

/** `/api/boards/1?x=1` → `<apiBase>/boards/1?x=1`, path and query untouched. */
export function upstreamUrl(requestUrl: URL, apiBase: string): URL {
  const url = new URL(apiBase);
  const path = requestUrl.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  url.pathname = url.pathname.replace(/\/$/, '') + path;
  url.search = requestUrl.search;
  return url;
}

/**
 * The request's headers for the API. X-Forwarded-For carries a single
 * address, the client's. With the relay secret (`relaySecret()`), it also
 * vouches for that address (`x-kanbase-client-ip` + `x-kanbase-relay`): on
 * Vercel the API sees the relay's servers, and believes only a vouched IP
 * for its login rate limit. Relay headers a client sent are dropped.
 *
 * The client address is trusted only behind Vercel, which overwrites
 * x-real-ip and X-Forwarded-For with the address it sees. Anywhere else
 * (next start on a server exposed directly), a client could send its own
 * and bypass the rate limit: put a proxy that overwrites them in front.
 */
export function upstreamHeaders(incoming: Headers, secret?: string): Headers {
  const headers = new Headers(incoming);
  headers.delete('host');
  headers.delete('x-kanbase-relay');
  headers.delete('x-kanbase-client-ip');
  const clientIp =
    incoming.get('x-real-ip')?.trim() ||
    incoming.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (clientIp) headers.set('x-forwarded-for', clientIp);
  else headers.delete('x-forwarded-for');
  if (clientIp && secret) {
    headers.set('x-kanbase-client-ip', clientIp);
    headers.set('x-kanbase-relay', secret);
  }
  return headers;
}
