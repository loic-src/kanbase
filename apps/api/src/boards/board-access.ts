import { NotFoundException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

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
 * First step of every transaction that changes a board, or what is in it:
 * locks it, then raises its version. Changes to one board are then made one
 * at a time, so positions, limits and rights are read as they will be written.
 * One lock for all, always taken first (after lockUser() when both are
 * needed) and in the same order: no two requests wait for each other.
 */
export async function changeBoards(
  tx: Prisma.TransactionClient,
  ...ids: string[]
): Promise<void> {
  const locked = await tx.$queryRaw<unknown[]>`
    SELECT 1 FROM "Board" WHERE "id" = ANY(${ids}::uuid[])
    ORDER BY "id" FOR UPDATE`;
  if (locked.length < new Set(ids).size)
    throw new NotFoundException('Board not found');
  await tx.board.updateMany({
    where: { id: { in: ids } },
    data: { version: { increment: 1 } },
  });
}

/** What to change moved to another board before that one was locked. */
class Moved extends Error {}

/**
 * Changes what is on one or two boards. `boardsOf` finds them, and refuses a
 * user who has no access; it is asked again once they are locked, since a
 * card may have left, or the user been removed, in between.
 */
export async function changeInBoards<T>(
  prisma: PrismaClient,
  boardsOf: (db: Prisma.TransactionClient) => Promise<string[]>,
  change: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (;;) {
    const boards = await boardsOf(prisma);
    try {
      return await prisma.$transaction(async (tx) => {
        await changeBoards(tx, ...boards);
        const now = await boardsOf(tx);
        if (now.some((id) => !boards.includes(id))) throw new Moved();
        return change(tx);
      });
    } catch (error) {
      if (!(error instanceof Moved)) throw error;
    }
  }
}
