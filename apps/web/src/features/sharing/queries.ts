'use client';

import type {
  BoardDetail,
  Invitation,
  InvitationLink,
  InviteRequest,
  JoinedBoard,
  ReceivedInvitation,
} from '@kanbase/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { ME_KEY } from '../auth/session';
import {
  BOARDS_KEY,
  boardKey,
  forgetBoard,
  LIST_CHECK_MS,
} from '../boards/queries';
import { isGone, refusalOf } from './refusal';

/** The invitations sent to the signed-in user's address. */
export const RECEIVED_KEY = ['received-invitations'] as const;

/** What the page of an emailed link shows. The token goes in the body. */
export function useInvitationLink(token: string | null) {
  return useQuery({
    queryKey: ['invitation-link', token],
    queryFn: ({ signal }) =>
      apiFetch<InvitationLink>('/invitations/link', {
        method: 'POST',
        body: { token },
        signal,
      }),
    enabled: token !== null,
  });
}

/** Joins the board of an emailed link, which also confirms the address. */
export function useAcceptLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      apiFetch<JoinedBoard>('/invitations/link/accept', {
        method: 'POST',
        body: { token },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY });
      void queryClient.invalidateQueries({ queryKey: RECEIVED_KEY });
    },
  });
}

export function useDeclineLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      apiFetch<void>('/invitations/link/decline', {
        method: 'POST',
        body: { token },
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: RECEIVED_KEY }),
  });
}

/**
 * Those sent to the user's address, asked for again whenever the tab is
 * shown (the email may have just been read in another one), and regularly
 * while it is visible. Not while one is being answered: the list would show
 * it again, or lose it before its answer.
 */
export function useReceivedInvitations() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: RECEIVED_KEY,
    queryFn: ({ signal }) =>
      apiFetch<ReceivedInvitation[]>('/invitations', { signal }),
    refetchOnWindowFocus: 'always',
    refetchInterval: () =>
      queryClient.isMutating() > 0 ? false : LIST_CHECK_MS,
  });
}

/** Joins a board from "My boards". One gone meanwhile (404) leaves the list. */
export function useAcceptInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<JoinedBoard>(`/invitations/${id}/accept`, { method: 'POST' }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY }),
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: RECEIVED_KEY }),
  });
}

/**
 * Takes an invitation off a list at once; a failure puts it back where it
 * was. One gone meanwhile (404) counts as done. `reload` runs after the last
 * one: a list loaded between two would show again the one still being sent.
 */
function useTakeOff<T extends { id: string }>(
  listKey: QueryKey,
  mutationKey: QueryKey,
  send: (id: string) => Promise<void>,
  reload: () => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    mutationFn: async (id: string) => {
      try {
        await send(id);
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const lists = queryClient.getQueriesData<T[]>({ queryKey: listKey });
      queryClient.setQueriesData<T[]>({ queryKey: listKey }, (now) =>
        now?.filter((item) => item.id !== id),
      );
      const index = (list: T[]) => list.findIndex((item) => item.id === id);
      const list = lists
        .map(([, data]) => data ?? [])
        .findLast((data) => index(data) >= 0);
      return list && { index: index(list), item: list[index(list)]! };
    },
    onError: (_error, id, old) => {
      if (!old) return;
      queryClient.setQueriesData<T[]>({ queryKey: listKey }, (now) =>
        !now || now.some((item) => item.id === id)
          ? now
          : now.toSpliced(old.index, 0, old.item),
      );
    },
    onSettled: () =>
      queryClient.isMutating({ mutationKey }) === 1 ? reload() : undefined,
  });
}

/** Declines an invitation from "My boards", shown at once. */
export function useDeclineInvitation() {
  const queryClient = useQueryClient();
  return useTakeOff<ReceivedInvitation>(
    RECEIVED_KEY,
    ['decline-invitation'],
    (id) => apiFetch<void>(`/invitations/${id}/decline`, { method: 'POST' }),
    () => queryClient.invalidateQueries({ queryKey: RECEIVED_KEY }),
  );
}

const boardInvitationsKey = (boardId: string) =>
  ['board-invitations', boardId] as const;

/**
 * The invitations of a board not answered yet, for its owner. Loaded again
 * at each new version of the board, which any answer raises.
 */
export function useBoardInvitations({ id, version }: BoardDetail) {
  return useQuery({
    queryKey: [...boardInvitationsKey(id), version],
    queryFn: ({ signal }) =>
      apiFetch<Invitation[]>(`/boards/${id}/invitations`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}

/**
 * After a change to a board's people: the board (its members), its
 * invitations, and the boards, which show who is on each. The change
 * is over once the first two show it.
 */
function usePeopleReload(boardId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: BOARDS_KEY, exact: true });
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: boardKey(boardId),
        exact: true,
      }),
      queryClient.invalidateQueries({
        queryKey: boardInvitationsKey(boardId),
      }),
    ]);
  };
}

/** Invites an address. */
export function useInvite(boardId: string) {
  const queryClient = useQueryClient();
  const reload = usePeopleReload(boardId);
  return useMutation({
    mutationFn: (email: string) =>
      apiFetch<Invitation>(`/boards/${boardId}/invitations`, {
        method: 'POST',
        body: { email } satisfies InviteRequest,
      }),
    onSuccess: reload,
    onError: (error) => {
      const code = refusalOf(error);
      // What is shown is out of date: the account's address, or the people.
      if (code === 'EMAIL_NOT_CONFIRMED')
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      else if (code) void reload();
    },
  });
}

/** Sends an invitation again, valid for as long as a new one. */
export function useResendInvitation(boardId: string) {
  const reload = usePeopleReload(boardId);
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<Invitation>(`/boards/${boardId}/invitations/${id}/resend`, {
        method: 'POST',
      }),
    onSuccess: reload,
    onError: (error) => {
      if (isGone(error)) void reload();
    },
  });
}

/** Cancels an invitation, shown at once. */
export function useCancelInvitation(boardId: string) {
  return useTakeOff<Invitation>(
    boardInvitationsKey(boardId),
    ['cancel-invitation', boardId],
    (id) =>
      apiFetch<void>(`/boards/${boardId}/invitations/${id}`, {
        method: 'DELETE',
      }),
    usePeopleReload(boardId),
  );
}

const removeMember = ({
  boardId,
  userId,
}: {
  boardId: string;
  userId: string;
}) =>
  apiFetch<void>(`/boards/${boardId}/members/${userId}`, { method: 'DELETE' });

/** Leaves someone else's board. One already gone (404) counts as left. */
export function useLeaveBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (member: { boardId: string; userId: string }) => {
      try {
        await removeMember(member);
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    },
    onSuccess: (_, { boardId }) => forgetBoard(queryClient, boardId),
  });
}

/** Removes an editor. One already gone (404) counts as removed. */
export function useRemoveMember(boardId: string) {
  return useMutation({
    mutationFn: async (userId: string) => {
      try {
        await removeMember({ boardId, userId });
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    },
    onSuccess: usePeopleReload(boardId),
  });
}
