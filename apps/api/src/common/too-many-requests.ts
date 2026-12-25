import { HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';

/** Refuses with a 429 that says how many seconds to wait. */
export function refuseTooMany(
  res: Response,
  seconds: number,
  message = 'Too many requests: try again later',
): never {
  res.setHeader('Retry-After', String(seconds));
  throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
}
