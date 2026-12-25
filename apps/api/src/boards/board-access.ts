import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * The boards a user can open and change: their own, and those they edit.
 * Every query about a board, or what is in it, goes through this filter; the
 * writes too, not only a check before them: a card may leave for a board the
 * user has no access to in between.
 */
export const accessibleBy = (userId: string) =>
  ({
    OR: [{ userId }, { members: { some: { userId } } }],
  }) satisfies Prisma.BoardWhereInput;

/**
 * Locks a board until the transaction ends: who is on it, or invited, then
 * changes one request at a time. After lockUser() when both are needed, so
 * that no two wait for each other.
 */
export async function lockBoard(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<void> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT 1 FROM "Board" WHERE "id" = ${id}::uuid FOR UPDATE`;
  if (rows.length === 0) throw new NotFoundException('Board not found');
}
