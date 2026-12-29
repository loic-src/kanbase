'use client';

import type { DueCard } from '@kanbase/shared';
import { useQuery } from '@tanstack/react-query';
import { useNow, useTimeZone } from 'next-intl';
import { apiFetch } from '../../lib/api';
import { LIST_CHECK_MS } from '../boards/queries';
import { groupDue } from './due-groups';

/** Loaded again after every change saved (providers.tsx). */
export const DUE_KEY = ['due-cards'] as const;

/**
 * The cards overdue or due in the coming days, on all the user's boards.
 * `watched`: asked for again regularly while the tab is visible.
 */
export function useDueCards({ watched = false }: { watched?: boolean } = {}) {
  return useQuery({
    queryKey: DUE_KEY,
    queryFn: ({ signal }) => apiFetch<DueCard[]>('/cards/due', { signal }),
    refetchInterval: watched && LIST_CHECK_MS,
    refetchOnWindowFocus: true,
  });
}

/** The same cards by day (undefined until loaded), moved on at midnight. */
export function useDueGroups(options?: { watched?: boolean }) {
  const { data, error } = useDueCards(options);
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';
  return { groups: data && groupDue(data, now, timeZone), error };
}
