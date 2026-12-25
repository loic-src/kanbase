import { Prisma } from '../generated/prisma/client.js';

/** What is ordered by position, and what it is ordered in. */
const KINDS = {
  list: { table: 'List', parent: 'Board', key: 'boardId' },
  card: { table: 'Card', parent: 'List', key: 'listId' },
  checklistItem: { table: 'ChecklistItem', parent: 'Card', key: 'cardId' },
} as const;
type Kind = keyof typeof KINDS;

/** Far wider than what a float cannot tell apart, at any likely position. */
const TIGHT = 1e-9;

const name = (identifier: string) => Prisma.raw(`"${identifier}"`);

/**
 * Locks the parent (a card's list, for instance) until the transaction ends:
 * its items are then added, moved and deleted with it one at a time. Before
 * reading their positions, or two added at once would get the same one. Both
 * parents of an item that changes parent, always in the same order: two items
 * crossing would otherwise wait for each other.
 */
export async function lockParent(
  tx: Prisma.TransactionClient,
  kind: Kind,
  ...parentIds: string[]
): Promise<void> {
  const { parent } = KINDS[kind];
  await tx.$queryRaw`
    SELECT 1 FROM ${name(parent)} WHERE "id" = ANY(${parentIds}::uuid[])
    ORDER BY "id" FOR UPDATE`;
}

/**
 * After an item is put at a position of the client's choice. Each drop in the
 * same place halves the gap, until a float has nothing left between two
 * neighbors: numbers the items 1, 2, 3… again well before that, in the order
 * they are in.
 */
export async function makeRoom(
  tx: Prisma.TransactionClient,
  kind: Kind,
  parentId: string,
  position: number,
): Promise<void> {
  const { table, key } = KINDS[kind];
  const [{ near }] = await tx.$queryRaw<[{ near: bigint }]>`
    SELECT count(*) AS near FROM ${name(table)}
    WHERE ${name(key)} = ${parentId}::uuid
      AND "position" BETWEEN ${position - TIGHT}::float8 AND ${position + TIGHT}::float8`;
  // One is the item itself.
  if (near <= 1n) return;
  await tx.$executeRaw`
    UPDATE ${name(table)} AS item SET "position" = ranked.rank
    FROM (
      SELECT "id", row_number() OVER (ORDER BY "position", "id") AS rank
      FROM ${name(table)} WHERE ${name(key)} = ${parentId}::uuid
    ) AS ranked
    WHERE item."id" = ranked."id"`;
}
