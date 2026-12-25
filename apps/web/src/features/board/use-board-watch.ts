'use client';

import type { BoardDetail, BoardVersion } from '@kanbase/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiFetch } from '../../lib/api';
import { BOARDS_KEY, boardKey } from '../boards/queries';
import { isMissingBoard } from './queries';

const CHECK_MS = 5_000;

/**
 * Shows what others change: asks for the board's version, and loads the board
 * again only when the one shown is behind (or gone). Every 5 seconds while
 * others are on the board (`live`) and the tab is visible; for any board, as
 * it opens and when the tab is shown again. A check that fails says nothing:
 * the "Connection lost" notice does.
 *
 * Nothing is loaded while a change is being saved or something is dragged
 * (`data-dragging`): the next check will do it.
 */
export function useBoardWatch(
  board: BoardDetail | undefined,
  { paused }: { paused: boolean },
): void {
  const queryClient = useQueryClient();
  const id = board?.id;
  const check = useQuery({
    // Not under BOARDS_KEY: loading the boards again must not run it.
    queryKey: ['board-version', id],
    queryFn: ({ signal }) =>
      apiFetch<BoardVersion>(`/boards/${id}/version`, { signal }),
    // An API not updated yet gives no version, and has no such route.
    enabled: board?.version !== undefined && !paused,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchInterval: board?.live ? CHECK_MS : false,
    refetchOnWindowFocus: 'always',
  });
  const latest = check.data?.version;
  const gone = isMissingBoard(check.error);
  // After each answer, even the same one: the board may have failed to load,
  // or had to wait, last time.
  const answeredAt = Math.max(check.dataUpdatedAt, check.errorUpdatedAt);

  useEffect(() => {
    if (!board || paused || !answeredAt) return;
    // Greater, not different: an answer may be older than the board, loaded
    // again since for a change made here.
    const behind = latest !== undefined && latest > (board.version ?? latest);
    if (!gone && !behind) return;
    const key = { queryKey: boardKey(board.id), exact: true };
    if (
      queryClient.isMutating() > 0 ||
      // Already on its way: asked again, a slow one would never arrive.
      queryClient.isFetching(key) > 0 ||
      document.querySelector('[data-dragging]')
    )
      return;
    void queryClient.invalidateQueries(key).then(() => {
      const now = queryClient.getQueryData<BoardDetail>(key.queryKey);
      // What the sidebar and "My boards" show of it.
      if (
        now &&
        (now.title !== board.title ||
          now.description !== board.description ||
          now.color !== board.color)
      )
        void queryClient.invalidateQueries({
          queryKey: BOARDS_KEY,
          exact: true,
        });
    });
  }, [queryClient, board, paused, latest, gone, answeredAt]);
}
