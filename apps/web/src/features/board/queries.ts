'use client';

import type {
  BoardDetail,
  Card,
  List,
  UpdateCardRequest,
  UpdateListRequest,
} from '@kanbase/shared';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { ApiError, apiFetch } from '../../lib/api';
import { boardKey } from '../boards/queries';

/** A whole board: its lists, their cards (archived too) and checklists. */
export function useBoard(id: string) {
  return useQuery({
    queryKey: boardKey(id),
    queryFn: ({ signal }) => apiFetch<BoardDetail>(`/boards/${id}`, { signal }),
  });
}

/**
 * The board does not exist for this user: deleted, someone else's (404),
 * or a link whose id is no UUID (400).
 */
export function isMissingBoard(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 404 || error.status === 400)
  );
}

/**
 * Loads the board again once a change is saved (the promise settles when
 * it shows), or when the API says the list is gone (404: changed elsewhere).
 */
function boardRefresh(queryClient: QueryClient, boardId: string) {
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: boardKey(boardId), exact: true });
  return {
    onSuccess: refresh,
    onError: (error: unknown) => {
      if (error instanceof ApiError && error.status === 404) void refresh();
    },
  };
}

/** Adds a card at the bottom of a list. */
export function useCreateCard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: { listId: string; title: string }) =>
      apiFetch<Card>('/cards', { method: 'POST', body: request }),
    ...boardRefresh(queryClient, boardId),
  });
}

/** Adds a list after the last one. */
export function useCreateList(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title: string) =>
      apiFetch<List>('/lists', { method: 'POST', body: { boardId, title } }),
    ...boardRefresh(queryClient, boardId),
  });
}

/** Renames a list or moves it (a new position). */
export function useUpdateList(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...request }: UpdateListRequest & { id: string }) =>
      apiFetch<List>(`/lists/${id}`, { method: 'PATCH', body: request }),
    ...boardRefresh(queryClient, boardId),
  });
}

/** Deletes a list with its cards. One already gone (404) counts as deleted. */
export function useDeleteList(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await apiFetch<void>(`/lists/${id}`, { method: 'DELETE' });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    ...boardRefresh(queryClient, boardId),
  });
}

/** Changes a card (title, priority, due date, list, archived). */
export function useUpdateCard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...request }: UpdateCardRequest & { id: string }) =>
      apiFetch<Card>(`/cards/${id}`, { method: 'PATCH', body: request }),
    ...boardRefresh(queryClient, boardId),
  });
}

/**
 * Moves a card to the bottom of a list of another board, then loads both
 * boards again.
 */
export function useMoveCardToBoard(boardId: string) {
  const queryClient = useQueryClient();
  const refresh = (id: string) =>
    queryClient.invalidateQueries({ queryKey: boardKey(id), exact: true });
  return useMutation({
    mutationFn: ({
      id,
      listId,
    }: {
      id: string;
      listId: string;
      toBoardId: string;
    }) => apiFetch<Card>(`/cards/${id}`, { method: 'PATCH', body: { listId } }),
    onSuccess: (_, { toBoardId }) =>
      Promise.all([refresh(boardId), refresh(toBoardId)]),
    onError: (error: unknown) => {
      if (error instanceof ApiError && error.status === 404)
        void refresh(boardId);
    },
  });
}

/** Deletes a card. One already gone (404) counts as deleted. */
export function useDeleteCard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await apiFetch<void>(`/cards/${id}`, { method: 'DELETE' });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    ...boardRefresh(queryClient, boardId),
  });
}
