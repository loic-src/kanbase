'use client';

import { useStoredChoice } from '../../lib/use-stored-choice';
import { isBoardSort, type BoardSort } from './board-list';

export const BOARD_SORT_KEY = 'kanbase-boards-sort';

/** The order of « Mes tableaux », kept in the browser (newest first by default). */
export function useBoardSort(): [BoardSort, (sort: BoardSort) => void] {
  return useStoredChoice(BOARD_SORT_KEY, isBoardSort, 'newest');
}
