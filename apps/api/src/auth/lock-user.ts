import type { Prisma } from '../generated/prisma/client.js';

/**
 * First step of every transaction that changes how an account signs in, or
 * the links sent for it: they run one after the other, and each reads what
 * the one before left. Always first, so that no two wait for each other.
 */
export const lockUser = (tx: Prisma.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id}::uuid FOR UPDATE`;
