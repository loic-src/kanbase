import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Login attempts allowed per IP + email pair within the window. */
export const LOGIN_ATTEMPTS_LIMIT = 5;
export const LOGIN_ATTEMPTS_WINDOW_MS = 15 * 60 * 1000;

/**
 * Rate limits POST /auth/login per IP + email pair (the IP the web app's
 * relay vouches for, else the one the API sees):
 * - per IP only would block every user once the web app relays all calls
 *   through its own server;
 * - per email only would let anyone lock a user out of their account.
 * Counters live in memory: fine for a single API instance.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    const email: unknown = req.body?.email;
    // Guards run before the validation pipe: normalize like CredentialsDto.
    const normalized =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    // Behind the web app's relay, the client IP it vouched for.
    const ip = (req.relayedClientIp ?? req.ip) as string;
    return Promise.resolve(`${ip}:${normalized}`);
  }
}
