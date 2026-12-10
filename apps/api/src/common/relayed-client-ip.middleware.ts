import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

/** Sent by the web app's relay: the shared secret, then the client's IP. */
export const RELAY_SECRET_HEADER = 'x-kanbase-relay';
export const CLIENT_IP_HEADER = 'x-kanbase-client-ip';

declare module 'express-serve-static-core' {
  interface Request {
    /** The client's IP vouched for by the web app's relay, if any. */
    relayedClientIp?: string;
  }
}

function sameSecret(sent: string, secret: string): boolean {
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The web app relays every call from its own servers (Vercel), so the API
 * sees their address. The relay sends the client's IP with a secret shared
 * with the API; only then is that IP believed (`req.relayedClientIp`).
 * Anyone else calling the API directly cannot vouch for an IP: raising
 * `trust proxy` instead would let them forge X-Forwarded-For.
 */
export function relayedClientIp(secret: string | undefined) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const sent = req.get(RELAY_SECRET_HEADER);
    const ip = req.get(CLIENT_IP_HEADER)?.trim();
    if (secret && sent && ip && isIP(ip) && sameSecret(sent, secret)) {
      req.relayedClientIp = ip;
    }
    // Never passed on: the secret stays out of logs and handlers.
    delete req.headers[RELAY_SECRET_HEADER];
    delete req.headers[CLIENT_IP_HEADER];
    next();
  };
}
