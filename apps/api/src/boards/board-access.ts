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
