'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { isBoardSort, type BoardSort } from './board-list';

export const BOARD_SORT_KEY = 'kanbase-boards-sort';

/** Fired on window when this tab changes the sort. */
const CHANGE_EVENT = 'kanbase-boards-sort-change';

/** A choice made in this page that localStorage could not save. */
let unsavedSort: BoardSort | null = null;

function readSort(): BoardSort {
  if (unsavedSort) return unsavedSort;
  try {
    const saved = localStorage.getItem(BOARD_SORT_KEY);
    return isBoardSort(saved) ? saved : 'newest';
  } catch {
    return 'newest';
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The order of « Mes tableaux », kept in the browser (newest first by default). */
export function useBoardSort(): [BoardSort, (sort: BoardSort) => void] {
  const sort = useSyncExternalStore(
    subscribe,
    readSort,
    (): BoardSort => 'newest',
  );
  const setSort = useCallback((next: BoardSort) => {
    try {
      localStorage.setItem(BOARD_SORT_KEY, next);
      unsavedSort = null;
    } catch {
      // Storage unavailable or full: the choice lasts until the page is reloaded.
      unsavedSort = next;
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [sort, setSort];
}
