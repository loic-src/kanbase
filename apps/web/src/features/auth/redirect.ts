import { ApiError } from '../../lib/api';

/** Where to go after signing in when `next` is missing or unsafe. */
export const HOME = '/boards';
export const PROTECTED = '/boards';
const AUTH_PAGES = ['/login', '/signup'];

function isAuthPage(path: string): boolean {
  const pathname = path.split(/[?#]/)[0]!;
  return AUTH_PAGES.includes(pathname);
}

/**
 * `next` if it is a path of this site, else the boards: never an open
 * redirect (`//host`, `/\host` and absolute URLs leave the site), never
 * back to the sign-in pages.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/')) return HOME;
  if (next.startsWith('//') || next.startsWith('/\\')) return HOME;
  if (isAuthPage(next)) return HOME;
  return next;
}

/**
 * For a page request: the sign-in URL when it needs a session and has
 * none, else null. Only the cookie's presence is checked here; the API
 * checks it is valid (a stale cookie ends on /login through a 401).
 */
export function protectedRedirect(
  pathname: string,
  search: string,
  hasSession: boolean,
): string | null {
  const isProtected =
    pathname === PROTECTED || pathname.startsWith(`${PROTECTED}/`);
  if (!isProtected || hasSession) return null;
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}

/**
 * After a request failed: the sign-in URL when the session is gone (401),
 * else null. On the sign-in pages a 401 is the form's business.
 */
export function sessionLostRedirect(
  error: unknown,
  pathname: string,
  search: string,
): string | null {
  if (!(error instanceof ApiError) || error.status !== 401) return null;
  if (isAuthPage(pathname)) return null;
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}
