'use client';

import type {
  Board,
  CreateBoardRequest,
  UpdateBoardRequest,
} from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '../../lib/api';
import { newestFirst } from './board-list';

export const BOARDS_KEY = ['boards'] as const;

/** One board (its page): under BOARDS_KEY, so refreshing the boards refreshes it. */
export const boardKey = (id: string) => [...BOARDS_KEY, id] as const;

const fetchBoards = ({ signal }: { signal: AbortSignal }) =>
  apiFetch<Board[]>('/boards', { signal });

/** The user's boards, newest first. */
export function useBoards() {
  return useQuery({
    queryKey: BOARDS_KEY,
    queryFn: fetchBoards,
    select: newestFirst,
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
 * Deletes a board, then lists the boards again. A board already gone
 * (deleted in another tab: 404) counts as deleted. Its own page is not
 * loaded again: it would answer 404 before the page leaves.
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
    onSuccess: async (_, id) => {
      // Marked stale but not loaded again: its page, still open, keeps
      // showing it until it leaves (removed from the cache, the page would
      // load it again at once and show « introuvable »).
      await queryClient.invalidateQueries({
        queryKey: boardKey(id),
        refetchType: 'none',
      });
      return queryClient.invalidateQueries({
        queryKey: BOARDS_KEY,
        exact: true,
      });
    },
  });
}
