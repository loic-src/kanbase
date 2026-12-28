import {
  richTextPlainText,
  type BoardDetail,
  type Priority,
} from '@kanbase/shared';
import { matches } from '../../lib/fold';

/** A card as GET /boards/:id returns it, with its checklist. */
export type BoardCard = BoardDetail['lists'][number]['cards'][number];

/** Among the people of a filter: the cards assigned to nobody. */
export const NOBODY = 'nobody';

export interface CardFilter {
  query: string;
  /** Any of them; empty, all cards. */
  priorities: ReadonlySet<Priority>;
  /** The ids of people, or NOBODY: any of them; empty, all cards. */
  people: ReadonlySet<string>;
}

export const NO_FILTER = {
  priorities: new Set<Priority>(),
  people: new Set<string>(),
} as const;

const assignedToAny = (
  { assigneeIds = [] }: BoardCard,
  people: ReadonlySet<string>,
) =>
  assigneeIds.length === 0
    ? people.has(NOBODY)
    : assigneeIds.some((id) => people.has(id));

/**
 * The cards a list shows: never the archived ones, and only those whose
 * title or description contains the query, that have one of the chosen
 * priorities and are assigned to one of the chosen people.
 * The cards in `keep` (just added) show whatever the filter.
 */
export function visibleCards(
  cards: readonly BoardCard[],
  { query, priorities, people }: CardFilter,
  keep: ReadonlySet<string> = new Set(),
): BoardCard[] {
  return cards.filter(
    (card) =>
      !card.archived &&
      (keep.has(card.id) ||
        ((priorities.size === 0 ||
          (card.priority !== null && priorities.has(card.priority))) &&
          (people.size === 0 || assignedToAny(card, people)) &&
          matches(query, card.title, richTextPlainText(card.description)))),
  );
}
