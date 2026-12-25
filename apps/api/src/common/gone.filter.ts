import { type ArgumentsHost, Catch, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '../generated/prisma/client.js';

/** No such row to change; the row it belongs to does not exist. */
const GONE = new Set(['P2025', 'P2003']);

/**
 * What a request is about can be deleted by another one, between the check of
 * its owner and the write: 404, as if it had been gone from the start.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class GoneFilter extends BaseExceptionFilter {
  override catch(
    error: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    super.catch(GONE.has(error.code) ? new NotFoundException() : error, host);
  }
}
