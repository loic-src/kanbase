import { type BoardMember, BoardRole } from '@kanbase/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** What the members of a board see of each other, and nothing more. */
const memberFields = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

/** What `membersOf()` reads of a board. */
export const boardMembers = {
  user: { select: memberFields },
  members: {
    orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
    select: { user: { select: memberFields } },
  },
} satisfies Prisma.BoardSelect;

type Person = Omit<BoardMember, 'role'>;

/** The owner first, then the editors as they joined. */
export const membersOf = (board: {
  user: Person;
  members: { user: Person }[];
}): BoardMember[] => [
  { ...board.user, role: BoardRole.OWNER },
  ...board.members.map(({ user }) => ({ ...user, role: BoardRole.EDITOR })),
];
