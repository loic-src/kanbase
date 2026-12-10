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

type Placed = { id: string; position: number };

/**
 * Where the item `id` goes once moved to `toIndex` among `items` (sorted,
 * `toIndex` counted after the move), or null when it stays in its place.
 */
export function droppedPosition(
  items: readonly Placed[],
  id: string,
  toIndex: number,
): number | null {
  const from = items.findIndex((item) => item.id === id);
  if (from === toIndex) return null;
  const others = items.filter((item) => item.id !== id);
  return positionBetween(
    others[toIndex - 1]?.position,
    others[toIndex]?.position,
  );
}

/**
 * Where a card dropped in a list goes. `cards` are all the list's cards
 * (hidden by the filter or archived too), sorted; `shown` are the ids shown
 * in the list, in their new order, the dropped card's among them. The card
 * goes right after the shown card above it; at the top, right before the
 * shown card below it; alone, after all the others.
 */
export function cardDropPosition(
  cards: readonly Placed[],
  shown: readonly string[],
  cardId: string,
): number {
  const others = cards.filter((card) => card.id !== cardId);
  const index = shown.indexOf(cardId);
  const at = (id: string | undefined) =>
    others.findIndex((card) => card.id === id);
  const above = at(shown[index - 1]);
  if (above >= 0)
    return positionBetween(
      others[above]!.position,
      others[above + 1]?.position,
    );
  const below = at(shown[index + 1]);
  if (below >= 0)
    return positionBetween(
      others[below - 1]?.position,
      others[below]!.position,
    );
  return positionBetween(others.at(-1)?.position, undefined);
}
