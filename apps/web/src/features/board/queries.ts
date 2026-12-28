'use client';

import type {
  BoardDetail,
  Card,
  ChecklistItem,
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

/** A list to delete only if empty has cards. */
export const hasCards = (error: unknown) =>
  error instanceof ApiError && error.status === 409;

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

/**
 * Deletes a list with its cards. One already gone (404) counts as deleted.
 * `onlyIfEmpty`: refused (409) if cards were added elsewhere; the board is
 * loaded again before it fails.
 */
export function useDeleteList(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      onlyIfEmpty = false,
    }: {
      id: string;
      onlyIfEmpty?: boolean;
    }) => {
      try {
        const query = onlyIfEmpty ? '?onlyIfEmpty=true' : '';
        await apiFetch<void>(`/lists/${id}${query}`, { method: 'DELETE' });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) {
          if (hasCards(error))
            await queryClient.invalidateQueries({
              queryKey: boardKey(boardId),
              exact: true,
            });
          throw error;
        }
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

/** Adds an unchecked item at the end of a card's checklist. */
export function useCreateChecklistItem(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, text }: { cardId: string; text: string }) =>
      apiFetch<ChecklistItem>(`/cards/${cardId}/checklist`, {
        method: 'POST',
        body: { text },
      }),
    ...boardRefresh(queryClient, boardId),
  });
}

/** Renames a checklist item. */
export function useUpdateChecklistItem(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      apiFetch<ChecklistItem>(`/checklist/${id}`, {
        method: 'PATCH',
        body: { text },
      }),
    ...boardRefresh(queryClient, boardId),
  });
}

/** The board with one checklist item checked or not. */
function withDone(board: BoardDetail, id: string, done: boolean): BoardDetail {
  return {
    ...board,
    lists: board.lists.map((list) => ({
      ...list,
      cards: list.cards.map((card) =>
        card.checklist.some((item) => item.id === id)
          ? {
              ...card,
              checklist: card.checklist.map((item) =>
                item.id === id ? { ...item, done } : item,
              ),
            }
          : card,
      ),
    })),
  };
}

/**
 * Checks or unchecks a checklist item, shown at once (the one change that
 * does not wait for the board: a box answers the click). A failure puts
 * the box back; the board is loaded again either way.
 */
export function useToggleChecklistItem(boardId: string) {
  const queryClient = useQueryClient();
  const key = boardKey(boardId);
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiFetch<ChecklistItem>(`/checklist/${id}`, {
        method: 'PATCH',
        body: { done },
      }),
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const before = queryClient.getQueryData<BoardDetail>(key);
      if (before) queryClient.setQueryData(key, withDone(before, id, done));
      return { id, done };
    },
    onError: (_error, _variables, context) => {
      const board = queryClient.getQueryData<BoardDetail>(key);
      if (board && context)
        queryClient.setQueryData(
          key,
          withDone(board, context.id, !context.done),
        );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: key, exact: true }),
  });
}

const byPosition = <T extends { position: number }>(items: T[]) =>
  items.toSorted((a, b) => a.position - b.position);

/**
 * The board with a card at `position` in `listId` (taken from its list);
 * unchanged when that list is not on the board.
 */
function withCardAt(
  board: BoardDetail,
  id: string,
  listId: string,
  position: number,
): BoardDetail {
  const moved = board.lists
    .flatMap((list) => list.cards)
    .find((card) => card.id === id);
  // A list gone meanwhile (deleted): the card stays where it is.
  if (!moved || !board.lists.some((list) => list.id === listId)) return board;
  return {
    ...board,
    lists: board.lists.map((list) => {
      const cards = list.cards.filter((card) => card.id !== id);
      return {
        ...list,
        cards:
          list.id === listId
            ? byPosition([...cards, { ...moved, listId, position }])
            : cards,
      };
    }),
  };
}

/** The board with a list at `position`. */
function withListAt(
  board: BoardDetail,
  id: string,
  position: number,
): BoardDetail {
  return {
    ...board,
    lists: byPosition(
      board.lists.map((list) =>
        list.id === id ? { ...list, position } : list,
      ),
    ),
  };
}

/** The board with a checklist item at `position` in its card. */
function withItemAt(
  board: BoardDetail,
  id: string,
  position: number,
): BoardDetail {
  return {
    ...board,
    lists: board.lists.map((list) => ({
      ...list,
      cards: list.cards.map((card) =>
        card.checklist.some((item) => item.id === id)
          ? {
              ...card,
              checklist: byPosition(
                card.checklist.map((item) =>
                  item.id === id ? { ...item, position } : item,
                ),
              ),
            }
          : card,
      ),
    })),
  };
}

/**
 * A change shown at once (drag and drop: the item stays where it is
 * dropped; a priority shows as soon as it is chosen). `apply` writes it
 * into the board, `snapshot` reads what it changes beforehand, and on a
 * failure `restore` puts that back in the board as it is then (other
 * changes stay). The board is loaded again after the last change.
 */
function useOptimisticChange<V, R, O>(
  boardId: string,
  send: (variables: V) => Promise<R>,
  apply: (board: BoardDetail, variables: V) => BoardDetail,
  snapshot: (board: BoardDetail, variables: V) => O | undefined,
  restore: (board: BoardDetail, old: O) => BoardDetail,
  queue: 'moves' | 'changes' = 'changes',
) {
  const queryClient = useQueryClient();
  const key = boardKey(boardId);
  const mutationKey = ['changes', boardId];
  return useMutation({
    mutationFn: send,
    // One request at a time per queue, in order (each still shows at
    // once): quick changes (a key held down) are saved as made. Moves have
    // their own queue, so a drop never waits behind a color.
    mutationKey,
    scope: { id: `${queue}-${boardId}` },
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const board = queryClient.getQueryData<BoardDetail>(key);
      if (!board) return undefined;
      const old = snapshot(board, variables);
      queryClient.setQueryData(key, apply(board, variables));
      return old;
    },
    onError: (_error, _variables, old) => {
      const board = queryClient.getQueryData<BoardDetail>(key);
      if (board && old !== undefined)
        queryClient.setQueryData(key, restore(board, old));
    },
    // Reloaded after the last change (of both queues) only: a reload
    // between two would show the first one alone for a moment.
    onSettled: () =>
      queryClient.isMutating({ mutationKey }) === 1
        ? queryClient.invalidateQueries({ queryKey: key, exact: true })
        : undefined,
  });
}

/** A move: the same function puts the item there, or back. */
function useOptimisticMove<V, R>(
  boardId: string,
  send: (variables: V) => Promise<R>,
  place: (board: BoardDetail, variables: V) => BoardDetail,
  before: (board: BoardDetail, variables: V) => V | undefined,
) {
  return useOptimisticChange(boardId, send, place, before, place, 'moves');
}

type CardMove = { id: string; listId: string; position: number };
type Move = { id: string; position: number };

/** Moves a card in its list or to another one of the board, shown at once. */
export function useMoveCard(boardId: string) {
  return useOptimisticMove<CardMove, Card>(
    boardId,
    ({ id, ...body }) =>
      apiFetch<Card>(`/cards/${id}`, { method: 'PATCH', body }),
    (board, { id, listId, position }) =>
      withCardAt(board, id, listId, position),
    (board, { id }) => {
      const card = board.lists
        .flatMap((list) => list.cards)
        .find((card) => card.id === id);
      return card && { id, listId: card.listId, position: card.position };
    },
  );
}

/** Moves a list, shown at once. */
export function useMoveList(boardId: string) {
  return useOptimisticMove<Move, List>(
    boardId,
    ({ id, position }) =>
      apiFetch<List>(`/lists/${id}`, { method: 'PATCH', body: { position } }),
    (board, { id, position }) => withListAt(board, id, position),
    (board, { id }) => {
      const list = board.lists.find((list) => list.id === id);
      return list && { id, position: list.position };
    },
  );
}

/** Moves a checklist item in its card, shown at once. */
export function useMoveChecklistItem(boardId: string) {
  return useOptimisticMove<Move, ChecklistItem>(
    boardId,
    ({ id, position }) =>
      apiFetch<ChecklistItem>(`/checklist/${id}`, {
        method: 'PATCH',
        body: { position },
      }),
    (board, { id, position }) => withItemAt(board, id, position),
    (board, { id }) => {
      const item = board.lists
        .flatMap((list) => list.cards)
        .flatMap((card) => card.checklist)
        .find((item) => item.id === id);
      return item && { id, position: item.position };
    },
  );
}

const allCards = (board: BoardDetail) => board.lists.flatMap((l) => l.cards);

/** What a card change shown at once can touch: one click, nothing typed. */
type CardChange = { id: string } & Pick<
  UpdateCardRequest,
  'assigneeIds' | 'priority' | 'dueDate' | 'archived'
>;

/** The board with some of a card's fields changed. */
function withCard(board: BoardDetail, { id, ...fields }: CardChange) {
  return {
    ...board,
    lists: board.lists.map((list) => ({
      ...list,
      cards: list.cards.map((card) =>
        card.id === id ? { ...card, ...fields } : card,
      ),
    })),
  };
}

/**
 * Changes who a card is assigned to, its priority, due date or archived
 * state, shown at once; a failure puts back only those fields.
 */
export function useChangeCard(boardId: string) {
  return useOptimisticChange<CardChange, Card, CardChange>(
    boardId,
    ({ id, ...body }) =>
      apiFetch<Card>(`/cards/${id}`, { method: 'PATCH', body }),
    withCard,
    (board, change) => {
      const card = allCards(board).find((card) => card.id === change.id);
      if (!card) return undefined;
      const old: CardChange = { id: card.id };
      if ('assigneeIds' in change) old.assigneeIds = card.assigneeIds;
      if ('priority' in change) old.priority = card.priority;
      if ('dueDate' in change) old.dueDate = card.dueDate;
      if ('archived' in change) old.archived = card.archived;
      return old;
    },
    withCard,
  );
}

/** What a list change shown at once can touch. */
type ListChange = { id: string } & Pick<UpdateListRequest, 'color' | 'done'>;

/** The board with some of a list's fields changed. */
const withList = (board: BoardDetail, { id, ...fields }: ListChange) => ({
  ...board,
  lists: board.lists.map((list) =>
    list.id === id ? { ...list, ...fields } : list,
  ),
});

/**
 * Changes a list's color or status, shown at once; a failure puts back only
 * that field.
 */
export function useChangeList(boardId: string) {
  return useOptimisticChange<ListChange, List, ListChange>(
    boardId,
    ({ id, ...body }) =>
      apiFetch<List>(`/lists/${id}`, { method: 'PATCH', body }),
    withList,
    (board, change) => {
      const list = board.lists.find((list) => list.id === change.id);
      if (!list) return undefined;
      const old: ListChange = { id: list.id };
      if ('color' in change) old.color = list.color;
      if ('done' in change) old.done = list.done;
      return old;
    },
    withList,
  );
}

/** The board without a checklist item, or with one put back in its card. */
function withItems(
  board: BoardDetail,
  cardId: string,
  items: (checklist: ChecklistItem[]) => ChecklistItem[],
): BoardDetail {
  return {
    ...board,
    lists: board.lists.map((list) => ({
      ...list,
      cards: list.cards.map((card) =>
        card.id === cardId
          ? { ...card, checklist: items(card.checklist) }
          : card,
      ),
    })),
  };
}

/**
 * Deletes a checklist item, gone at once; a failure puts it back. One
 * already gone (404) counts as deleted.
 */
export function useDeleteChecklistItem(boardId: string) {
  return useOptimisticChange<string, void, ChecklistItem>(
    boardId,
    async (id) => {
      try {
        await apiFetch<void>(`/checklist/${id}`, { method: 'DELETE' });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    (board, id) => {
      const item = allCards(board)
        .flatMap((card) => card.checklist)
        .find((item) => item.id === id);
      return item
        ? withItems(board, item.cardId, (checklist) =>
            checklist.filter((other) => other.id !== id),
          )
        : board;
    },
    (board, id) =>
      allCards(board)
        .flatMap((card) => card.checklist)
        .find((item) => item.id === id),
    (board, item) =>
      withItems(board, item.cardId, (checklist) =>
        checklist.some((other) => other.id === item.id)
          ? checklist
          : byPosition([...checklist, item]),
      ),
  );
}
