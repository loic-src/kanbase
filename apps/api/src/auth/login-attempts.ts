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
  /** Attempts whose password is being checked. */
  private readonly underWay = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {}

  /**
   * Lets an attempt through (null), to close with `end`, or gives the seconds
   * to wait. Those under way count as failures until they end: checking a
   * password takes time, and many sent at once would all pass otherwise.
   */
  begin(key: string): number | null {
    const wait = this.blockedFor(key);
    if (wait !== null) return wait;
    const underWay = this.underWay.get(key) ?? 0;
    if (this.recentFailures(key) + underWay >= LOGIN_FAILURES_LIMIT) return 1;
    this.underWay.set(key, underWay + 1);
    return null;
  }

  end(key: string): void {
    const left = (this.underWay.get(key) ?? 0) - 1;
    if (left > 0) this.underWay.set(key, left);
    else this.underWay.delete(key);
  }

  private blockedFor(key: string): number | null {
    const blockedUntil = this.failures.get(key)?.blockedUntil;
    const left = blockedUntil === undefined ? 0 : blockedUntil - this.now();
    if (left > 0) return Math.ceil(left / 1000);
    if (blockedUntil !== undefined) this.failures.delete(key);
    return null;
  }

  failed(key: string): void {
    const now = this.now();
    this.forgetOld(now);
    const entry =
      this.recentFailures(key) > 0
        ? this.failures.get(key)!
        : { count: 0, since: now };
    entry.count += 1;
    if (entry.count >= LOGIN_FAILURES_LIMIT)
      entry.blockedUntil = now + LOGIN_FAILURES_WINDOW_MS;
    this.failures.set(key, entry);
  }

  succeeded(key: string): void {
    this.failures.delete(key);
  }

  /** Unblocks an email on every IP (see attemptKey). */
  forgetEmail(email: string): void {
    for (const key of this.failures.keys())
      if (key.endsWith(`:${email}`)) this.failures.delete(key);
  }

  private recentFailures(key: string): number {
    const entry = this.failures.get(key);
    return entry && this.now() - entry.since < LOGIN_FAILURES_WINDOW_MS
      ? entry.count
      : 0;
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
