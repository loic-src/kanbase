import type { Board } from '@kanbase/shared';

export const BOARD_SORTS = ['newest', 'oldest', 'name'] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

export function isBoardSort(value: unknown): value is BoardSort {
  return BOARD_SORTS.includes(value as BoardSort);
}

/** Lower case, without accents: « Comptabilité » → « comptabilite ». */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** The boards whose title or description contains the query (case and accents ignored). */
export function filterBoards(boards: readonly Board[], query: string): Board[] {
  const wanted = fold(query.trim());
  if (!wanted) return [...boards];
  return boards.filter(
    (board) =>
      fold(board.title).includes(wanted) ||
      (board.description !== null && fold(board.description).includes(wanted)),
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
