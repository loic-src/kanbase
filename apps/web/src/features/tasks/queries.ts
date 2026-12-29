'use client';

import type { Task } from '@kanbase/shared';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { LIST_CHECK_MS } from '../boards/queries';

/** Loaded again after every change saved (providers.tsx). */
export const TASKS_KEY = ['tasks'] as const;

/**
 * The user's tasks on all their boards, the most urgent first.
 * `watched`: asked for again regularly while the tab is visible.
 */
export function useTasks({ watched = false }: { watched?: boolean } = {}) {
  return useQuery({
    queryKey: TASKS_KEY,
    queryFn: ({ signal }) => apiFetch<Task[]>('/cards/mine', { signal }),
    refetchInterval: watched && LIST_CHECK_MS,
    refetchOnWindowFocus: true,
  });
}
