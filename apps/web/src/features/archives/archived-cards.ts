import { richTextPlainText, type BoardDetail } from '@kanbase/shared';
import { matches } from '../../lib/fold';
import type { BoardCard, BoardList } from '../card/find-card';

export interface ArchivedCard {
  card: BoardCard;
  list: BoardList;
}

/**
 * A board's archived cards with their lists, in the board's order (lists,
 * then cards), keeping those whose title or description contains the
 * query, case and accents ignored (as the board's filter).
 */
export function archivedCards(
  board: BoardDetail,
  query: string,
): ArchivedCard[] {
  return board.lists.flatMap((list) =>
    list.cards
      .filter(
        (card) =>
          card.archived &&
          matches(query, card.title, richTextPlainText(card.description)),
      )
      .map((card) => ({ card, list })),
  );
}
