'use client';

import type { BoardDetail } from '@kanbase/shared';
import { useQuery } from '@tanstack/react-query';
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
