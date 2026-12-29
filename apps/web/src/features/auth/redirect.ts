import { ApiError } from '../../lib/api';

/** Where to go after signing in when `next` is missing or unsafe. */
export const HOME = '/boards';
/** The page of an emailed invitation, signed in or not. */
export const INVITATION = '/invitation';
/** Pages that need a session, with everything under them. */
export const PROTECTED = ['/boards', '/tasks', '/account'];
const AUTH_PAGES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/confirm-email',
];

function isAuthPage(path: string): boolean {
  const pathname = path.split(/[?#]/)[0]!;
  return AUTH_PAGES.includes(pathname);
}

// Only used to resolve `next`: the real origin does not matter.
const BASE = 'http://kanbase.invalid';

/**
 * `next` if it is a path of this site, else the boards: never an open
 * redirect, never back to the sign-in pages. `next` is resolved as the
 * browser would (which drops tabs and newlines, so `/\t/host` is `//host`)
 * and kept only if it stays on this origin.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/')) return HOME;
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return HOME;
  }
  if (url.origin !== BASE || isAuthPage(url.pathname)) return HOME;
  return url.pathname + url.search + url.hash;
}

/** A sign-in page's address that keeps where to go next. */
export const withNext = (path: '/login' | '/signup', next: string): string =>
  next === HOME ? path : `${path}?next=${encodeURIComponent(next)}`;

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
  const isProtected = PROTECTED.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`),
  );
  if (!isProtected || hasSession) return null;
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}

/**
 * For the landing page: the boards when a session cookie is there (a
 * signed-in visitor goes straight to work), else null.
 */
export function homeRedirect(
  pathname: string,
  hasSession: boolean,
): string | null {
  return pathname === '/' && hasSession ? HOME : null;
}

/**
 * After a request failed: the sign-in URL when the session is gone (401),
 * else null. On the sign-in pages a 401 is the form's business, and the
 * invitation page shows to anyone.
 */
export function sessionLostRedirect(
  error: unknown,
  pathname: string,
  search: string,
): string | null {
  if (!(error instanceof ApiError) || error.status !== 401) return null;
  if (isAuthPage(pathname) || pathname === INVITATION) return null;
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}
