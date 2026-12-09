/**
 * A position between two neighbours (positions are floats): their middle,
 * one before the first, one after the last, or 1 when there is none.
 */
export function positionBetween(
  before: number | undefined,
  after: number | undefined,
): number {
  if (before !== undefined && after !== undefined) return (before + after) / 2;
  if (after !== undefined) return after - 1;
  if (before !== undefined) return before + 1;
  return 1;
}

/** Where the list at `index` goes once swapped with its left (-1) or right (1) neighbour. */
export function movedPosition(
  lists: readonly { position: number }[],
  index: number,
  direction: -1 | 1,
): number {
  return direction === -1
    ? positionBetween(lists[index - 2]?.position, lists[index - 1]?.position)
    : positionBetween(lists[index + 1]?.position, lists[index + 2]?.position);
}
