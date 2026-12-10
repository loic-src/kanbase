'use client';

import { useCallback, useMemo } from 'react';
import { useStoredChoice } from '../../lib/use-stored-choice';

/** List ids, comma-separated; empty: every list open. */
const isIdList = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w,-]*$/.test(value);

/**
 * The lists of a board collapsed in this browser (a view of one's own, not
 * the board's: kept per device, out of the API). Lists no longer on the
 * board are forgotten at the next change.
 */
export function useCollapsedLists(boardId: string, listIds: readonly string[]) {
  const [stored, store] = useStoredChoice(
    `kanbase-collapsed-lists:${boardId}`,
    isIdList,
    '',
  );
  const collapsed = useMemo(
    () => new Set(stored.split(',').filter(Boolean)),
    [stored],
  );
  const isCollapsed = useCallback(
    (listId: string) => collapsed.has(listId),
    [collapsed],
  );
  const toggle = useCallback(
    (listId: string) => {
      const next = new Set(collapsed);
      if (!next.delete(listId)) next.add(listId);
      store(listIds.filter((id) => next.has(id)).join(','));
    },
    [collapsed, listIds, store],
  );
  return { isCollapsed, toggle };
}
