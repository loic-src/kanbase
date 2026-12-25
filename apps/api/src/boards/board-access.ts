import type { Prisma } from '../generated/prisma/client.js';

/**
 * The boards a user can open and change: their own, and those they edit.
 * Every query about a board, or what is in it, goes through this filter.
 */
export const accessibleBy = (userId: string): Prisma.BoardWhereInput => ({
  OR: [{ userId }, { members: { some: { userId } } }],
});
