import { nextColor, type Board, type Color } from '@kanbase/shared';
import { matches } from '../../lib/fold';

/** Whether someone else is on it. */
export const isShared = (board: Board) => (board.members?.length ?? 0) > 1;

export const BOARD_SORTS = ['newest', 'oldest', 'name'] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

export function isBoardSort(value: unknown): value is BoardSort {
  return BOARD_SORTS.includes(value as BoardSort);
}

/** The boards whose title or description contains the query (case and accents ignored). */
export function filterBoards(boards: readonly Board[], query: string): Board[] {
  return boards.filter((board) =>
    matches(query, board.title, board.description),
  );
}

/** A sorted copy: newest or oldest first, or by name in the given language. */
export function sortBoards(
  boards: readonly Board[],
  sort: BoardSort,
  locale: string,
): Board[] {
  const copy = [...boards];
  if (sort === 'name') {
    const collator = new Intl.Collator(locale, {
      sensitivity: 'base',
      numeric: true,
    });
    return copy.sort((a, b) => collator.compare(a.title, b.title));
  }
  const direction = sort === 'newest' ? -1 : 1;
  return copy.sort(
    (a, b) => direction * a.createdAt.localeCompare(b.createdAt),
  );
}

/** Newest first (the API lists the oldest first). */
export function newestFirst(boards: readonly Board[]): Board[] {
  return [...boards].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * The color a new board is offered: the one after the newest board's (ties
 * broken by id, as the API does), turquoise without boards.
 */
export function nextBoardColor(boards: readonly Board[] | undefined): Color {
  let newest: Board | undefined;
  for (const board of boards ?? []) {
    if (
      !newest ||
      board.createdAt > newest.createdAt ||
      (board.createdAt === newest.createdAt && board.id > newest.id)
    )
      newest = board;
  }
  return newest ? nextColor(newest.color) : 'TURQUOISE';
}
