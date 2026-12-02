/**
 * Lists, cards and checklist items are ordered by a float `position`.
 * Appending puts the item 1 after the last one. Moving between two items is
 * done by the client, which sends the average of its neighbours' positions.
 */
export function positionAfter(lastPosition: number | null): number {
  return (lastPosition ?? 0) + 1;
}
