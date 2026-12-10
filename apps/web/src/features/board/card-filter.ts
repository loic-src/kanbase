import { richTextPlainText, type BoardDetail } from '@kanbase/shared';
import { matches } from '../../lib/fold';

/** A card as GET /boards/:id returns it, with its checklist. */
export type BoardCard = BoardDetail['lists'][number]['cards'][number];

export const PRIORITY_FILTERS = ['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const;
export type PriorityFilter = (typeof PRIORITY_FILTERS)[number];

export interface CardFilter {
  query: string;
  priority: PriorityFilter;
}

/**
 * The cards a list shows: never the archived ones, and only those whose
 * title or description contains the query and that have the chosen priority.
 * The cards in `keep` (just added) show whatever the filter.
 */
export function visibleCards(
  cards: readonly BoardCard[],
  { query, priority }: CardFilter,
  keep: ReadonlySet<string> = new Set(),
): BoardCard[] {
  return cards.filter(
    (card) =>
      !card.archived &&
      (keep.has(card.id) ||
        ((priority === 'ALL' || card.priority === priority) &&
          matches(query, card.title, richTextPlainText(card.description)))),
  );
}
