'use client';

import type { InvitationLink, JoinedBoard } from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { ME_KEY } from '../auth/session';
import { BOARDS_KEY } from '../boards/queries';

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
