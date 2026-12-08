'use client';

import type { Board, CreateBoardRequest } from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { newestFirst } from './board-hue';

export const BOARDS_KEY = ['boards'] as const;

/** The user's boards, newest first. */
export function useBoards() {
  return useQuery({
    queryKey: BOARDS_KEY,
    queryFn: ({ signal }) => apiFetch<Board[]>('/boards', { signal }),
    select: newestFirst,
  });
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
