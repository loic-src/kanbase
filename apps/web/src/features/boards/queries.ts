'use client';

import type {
  Board,
  CreateBoardRequest,
  UpdateBoardRequest,
} from '@kanbase/shared';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { ApiError, apiFetch } from '../../lib/api';
import { newestFirst } from './board-list';

export const BOARDS_KEY = ['boards'] as const;

/** One board (its page): under BOARDS_KEY, so refreshing the boards refreshes it. */
export const boardKey = (id: string) => [...BOARDS_KEY, id] as const;

const fetchBoards = ({ signal }: { signal: AbortSignal }) =>
  apiFetch<Board[]>('/boards', { signal });

/** How often "My boards" asks for what others change, while it is shown. */
export const LIST_CHECK_MS = 30_000;

/**
 * The user's boards, newest first. `watched`: asked for again regularly while
 * the tab is visible (a board joined, renamed, or lost).
 */
export function useBoards({ watched = false }: { watched?: boolean } = {}) {
  return useQuery({
    queryKey: BOARDS_KEY,
    queryFn: fetchBoards,
    select: newestFirst,
    refetchInterval: watched && LIST_CHECK_MS,
  });
}

/** The boards already loaded (or as they arrive), without asking for them. */
export function useKnownBoards(): Board[] | undefined {
  return useQuery({
    queryKey: BOARDS_KEY,
    queryFn: fetchBoards,
    enabled: false,
  }).data;
}

/** Creates a board, then lists the boards again (the new tile shows up). */
export function useCreateBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateBoardRequest) =>
      apiFetch<Board>('/boards', { method: 'POST', body: request }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BOARDS_KEY }),
  });
}

/** Saves a board's title and description, then lists the boards again. */
export function useUpdateBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...request }: UpdateBoardRequest & { id: string }) =>
      apiFetch<Board>(`/boards/${id}`, { method: 'PATCH', body: request }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BOARDS_KEY }),
  });
}

/**
 * After a board was deleted or left: lists the boards again. Its own page,
 * still open, is marked stale but not loaded again: it keeps showing it until
 * it leaves (removed from the cache, the page would load it again at once and
 * show "not found").
 */
export async function forgetBoard(queryClient: QueryClient, id: string) {
  await queryClient.invalidateQueries({
    queryKey: boardKey(id),
    refetchType: 'none',
  });
  return queryClient.invalidateQueries({ queryKey: BOARDS_KEY, exact: true });
}

/**
 * Deletes a board, then lists the boards again. A board already gone
 * (deleted in another tab: 404) counts as deleted.
 */
export function useDeleteBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await apiFetch<void>(`/boards/${id}`, { method: 'DELETE' });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    onSuccess: (_, id) => forgetBoard(queryClient, id),
  });
}
