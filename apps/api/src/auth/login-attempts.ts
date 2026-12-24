import type { Request } from 'express';
import { clientIp } from '../common/client-ip.js';

/** Failed sign-ins allowed per IP + email pair within the window. */
export const LOGIN_FAILURES_LIMIT = 5;
export const LOGIN_FAILURES_WINDOW_MS = 15 * 60 * 1000;

/** The pair counted, for this request. */
export const attemptKey = (req: Request, email: string) =>
  `${clientIp(req)}:${email}`;

interface Failures {
  count: number;
  /** When the first failure of the current window happened. */
  since: number;
  /** Set at the fifth failure: no sign-in until then. */
  blockedUntil?: number;
}

/**
 * Failed sign-ins per IP + email pair: the fifth within 15 minutes blocks
 * that pair for 15 minutes; a successful sign-in starts over. Only failures
 * count, so signing in and out often never blocks anyone.
 * - per IP only would block every user once the web app relays all calls
 *   through its own servers;
 * - per email only would let anyone lock a user out of their account.
 * Counters live in memory: fine for a single API instance.
 */
export class LoginAttempts {
  private readonly failures = new Map<string, Failures>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Seconds left before this pair may try again, or null when it may now. */
  retryAfter(key: string): number | null {
    const blockedUntil = this.failures.get(key)?.blockedUntil;
    const left = blockedUntil === undefined ? 0 : blockedUntil - this.now();
    if (left > 0) return Math.ceil(left / 1000);
    if (blockedUntil !== undefined) this.failures.delete(key);
    return null;
  }

  failed(key: string): void {
    const now = this.now();
    this.forgetOld(now);
    const current = this.failures.get(key);
    const entry =
      current && now - current.since < LOGIN_FAILURES_WINDOW_MS
        ? current
        : { count: 0, since: now };
    entry.count += 1;
    if (entry.count >= LOGIN_FAILURES_LIMIT)
      entry.blockedUntil = now + LOGIN_FAILURES_WINDOW_MS;
    this.failures.set(key, entry);
  }

  succeeded(key: string): void {
    this.failures.delete(key);
  }

  /** Drops pairs neither blocked nor failed recently: memory stays bounded. */
  private forgetOld(now: number) {
    for (const [key, entry] of this.failures) {
      const over =
        (entry.blockedUntil ?? entry.since + LOGIN_FAILURES_WINDOW_MS) <= now;
      if (over) this.failures.delete(key);
    }
  }
}
