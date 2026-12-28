import type { Prisma } from '../generated/prisma/client.js';

/** What `withAssigneeIds()` reads of a card. */
export const cardAssignees = {
  assignees: { select: { userId: true }, orderBy: { userId: 'asc' } },
} satisfies Prisma.CardInclude;

/** The card as the API returns it: the ids of the people it is assigned to. */
export const withAssigneeIds = <T extends { assignees: { userId: string }[] }>({
  assignees,
  ...card
}: T) => ({ ...card, assigneeIds: assignees.map(({ userId }) => userId) });
