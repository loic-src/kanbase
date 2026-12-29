'use client';

import { useCallback, useMemo } from 'react';
import { useStoredChoice } from './use-stored-choice';

/** Ids, comma-separated; empty: everything open. */
const isIdList = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w,-]*$/.test(value);

/**
 * What is collapsed in this browser among `ids`, kept under `key` (a view of
 * one's own: kept per device, out of the API). Ids no longer there are
 * forgotten at the next change.
 */
export function useCollapsed(key: string, ids: readonly string[]) {
  const [stored, store] = useStoredChoice(key, isIdList, '');
  const collapsed = useMemo(
    () => new Set(stored.split(',').filter(Boolean)),
    [stored],
  );
  const isCollapsed = useCallback(
    (id: string) => collapsed.has(id),
    [collapsed],
  );
  const toggle = useCallback(
    (id: string) => {
      const next = new Set(collapsed);
      if (!next.delete(id)) next.add(id);
      store(ids.filter((each) => next.has(each)).join(','));
    },
    [collapsed, ids, store],
  );
  return { isCollapsed, toggle };
}
