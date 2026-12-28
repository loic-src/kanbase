import { UnauthorizedException } from '@nestjs/common';
import type { Prisma, User } from '../generated/prisma/client.js';

/**
 * First step of every transaction that changes how an account signs in, or
 * the links sent for it: they run one after the other, and each reads what
 * the one before left. Always first, so that no two wait for each other.
 * NO KEY: rows that point to the user (a card assigned to them) can still be
 * written meanwhile, by a request that already holds the board.
 */
export async function lockUser(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<User> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id}::uuid FOR NO KEY UPDATE`;
  return tx.user.findUniqueOrThrow({ where: { id } });
}

/**
 * The same, for a signed-in request. Refused if the password changed since
 * the request began: whoever sent it is signed out, and must not undo what
 * the owner has just done.
 */
export async function lockSignedInUser(
  tx: Prisma.TransactionClient,
  user: User,
): Promise<User> {
  const current = await lockUser(tx, user.id);
  if (current.sessionVersion !== user.sessionVersion)
    throw new UnauthorizedException();
  return current;
}
