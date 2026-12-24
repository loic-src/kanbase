import type { Request } from 'express';

/** The client IP the web app's relay vouches for, else the one seen. */
export const clientIp = (req: Request): string =>
  req.relayedClientIp ?? req.ip ?? '';
