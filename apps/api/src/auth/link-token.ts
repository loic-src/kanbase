import { createHash, randomBytes } from 'node:crypto';

// No slow hash needed: the token is random, there is nothing to guess.
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** A new token for a link sent by email, and what the database keeps of it. */
export function newLinkToken(ttlMs: number) {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    row: {
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + ttlMs),
    },
  };
}

/** After the #, the token reaches no server, so no access log. */
export const linkTo = (origin: string, path: string, token: string) =>
  new URL(`${path}#token=${token}`, origin).href;
