import type { BoardDetail } from '@kanbase/shared';

export type BoardList = BoardDetail['lists'][number];
export type BoardCard = BoardList['cards'][number];

/** A card of the board and its list, archived ones included; null if none. */
export function findCard(
  board: BoardDetail,
  id: string,
): { card: BoardCard; list: BoardList } | null {
  for (const list of board.lists) {
    const card = list.cards.find((c) => c.id === id);
    if (card) return { card, list };
  }
  return null;
}
