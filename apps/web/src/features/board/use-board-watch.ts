'use client';

import type { Board, BoardDetail, BoardVersion } from '@kanbase/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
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
 * Nothing changes under the user's hands: while a change is being saved or
 * something is dragged (`data-dragging`), the board waits, and the checks go
 * on, live or not, until it has caught up.
 */
export function useBoardWatch(
  board: BoardDetail | undefined,
  { paused }: { paused: boolean },
): void {
  const queryClient = useQueryClient();
  const id = board?.id;
  // Greater, not different: an answer may be older than the board, loaded
  // again since for a change made here.
  const isBehind = (latest: number | undefined) =>
    latest !== undefined && latest > (board?.version ?? latest);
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
    refetchInterval: ({ state }) =>
      board?.live ||
      isBehind(state.data?.version) ||
      isMissingBoard(state.error)
        ? CHECK_MS
        : false,
    refetchOnWindowFocus: 'always',
  });
  const behind = isBehind(check.data?.version);
  const gone = isMissingBoard(check.error);
  // After each answer, even the same one: the board may have failed to load,
  // or had to wait, last time.
  const answeredAt = Math.max(check.dataUpdatedAt, check.errorUpdatedAt);
  // The board being loaded: asked again, a slow one would never arrive.
  const loading = useRef<string | null>(null);

  useEffect(() => {
    if (!id || paused || !answeredAt || (!behind && !gone)) return;
    const key = boardKey(id);
    const busy = () =>
      queryClient.isMutating() > 0 ||
      queryClient.isFetching({ queryKey: key, exact: true }) > 0 ||
      document.querySelector('[data-dragging]') !== null;
    if (loading.current === id || busy()) return;
    // Its own query then says that it is gone.
    const lost = () =>
      void queryClient.invalidateQueries({ queryKey: key, exact: true });
    if (gone) return lost();
    loading.current = id;
    // Loaded apart, not through the board's own query: a drag or a change may
    // start before the answer, which then must not show.
    apiFetch<BoardDetail>(`/boards/${id}`)
      .then(
        (loaded) => {
          const shown = queryClient.getQueryData<BoardDetail>(key);
          if (shown && !busy() && (loaded.version ?? 0) > (shown.version ?? 0))
            queryClient.setQueryData(key, loaded);
        },
        (error: unknown) => {
          if (isMissingBoard(error)) lost();
        },
      )
      .finally(() => {
        if (loading.current === id) loading.current = null;
      });
  }, [queryClient, id, paused, behind, gone, answeredAt]);

  // What the sidebar and "My boards" show of it, whatever loaded the board: a
  // change made here may bring someone else's new title.
  const { title, description, color, members } = board ?? {};
  const people = members && JSON.stringify(members);
  useEffect(() => {
    const listed = queryClient
      .getQueryData<Board[]>(BOARDS_KEY)
      ?.find((other) => other.id === id);
    if (
      listed &&
      (listed.title !== title ||
        listed.description !== description ||
        listed.color !== color ||
        (people && JSON.stringify(listed.members) !== people))
    )
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY, exact: true });
  }, [queryClient, id, title, description, color, people]);
}
