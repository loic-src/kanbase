'use client';

import type {
  InvitationLink,
  JoinedBoard,
  ReceivedInvitation,
} from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { ME_KEY } from '../auth/session';
import { BOARDS_KEY, forgetBoard } from '../boards/queries';
import { isGone } from './refusal';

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

const DECLINING = ['decline-invitation'] as const;

/**
 * Those sent to the user's address, asked for again whenever the tab is
 * shown: the email may have just been read in another one.
 */
export function useReceivedInvitations() {
  return useQuery({
    queryKey: RECEIVED_KEY,
    queryFn: ({ signal }) =>
      apiFetch<ReceivedInvitation[]>('/invitations', { signal }),
    refetchOnWindowFocus: 'always',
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
 * Declines, shown at once; a failure puts it back where it was. One gone
 * meanwhile (404) counts as declined.
 */
export function useDeclineInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: DECLINING,
    mutationFn: async (id: string) => {
      try {
        await apiFetch<void>(`/invitations/${id}/decline`, { method: 'POST' });
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: RECEIVED_KEY });
      const before =
        queryClient.getQueryData<ReceivedInvitation[]>(RECEIVED_KEY) ?? [];
      queryClient.setQueryData<ReceivedInvitation[]>(
        RECEIVED_KEY,
        before.filter((invitation) => invitation.id !== id),
      );
      const index = before.findIndex((invitation) => invitation.id === id);
      return { index, invitation: before[index] };
    },
    onError: (_error, id, context) => {
      const { index, invitation } = context ?? {};
      if (!invitation) return;
      queryClient.setQueryData<ReceivedInvitation[]>(
        RECEIVED_KEY,
        (now = []) =>
          now.some((other) => other.id === id)
            ? now
            : now.toSpliced(index!, 0, invitation),
      );
    },
    // After the last one: a list loaded between two would show again the one
    // still being declined.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: DECLINING }) === 1)
        void queryClient.invalidateQueries({ queryKey: RECEIVED_KEY });
    },
  });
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
