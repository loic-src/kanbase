export const SESSION_COOKIE = 'access_token';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

/** What the session JWT holds. */
export interface SessionToken {
  sub: string;
  /** User.sessionVersion at sign-in; missing in the oldest sessions: 0. */
  version?: number;
}
