'use client';

import type {
  ChangeEmailRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
  User,
} from '@kanbase/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { ME_KEY } from '../auth/session';
import { BOARDS_KEY } from '../boards/queries';

/** Marks the changes below, so the page knows one is being sent. */
export const ACCOUNT_CHANGE = ['account'];

/**
 * A change that answers the user: the sidebar shows it at once. Shared boards
 * name their members: they are loaded again.
 */
function useUserChange<Request>(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ACCOUNT_CHANGE,
    mutationFn: (request: Request) =>
      apiFetch<User>(path, { method: 'PATCH', body: request }),
    onSuccess: async (user) => {
      // An older answer still on its way must not bring the old user back.
      await queryClient.cancelQueries({ queryKey: ME_KEY });
      queryClient.setQueryData(ME_KEY, user);
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY });
    },
  });
}

export const useUpdateProfile = () =>
  useUserChange<UpdateProfileRequest>('/auth/me');

export const useChangeEmail = () =>
  useUserChange<ChangeEmailRequest>('/auth/email');

/**
 * Keeps the current email. Pending until the account is read again. Without
 * ACCOUNT_CHANGE, which disables "Edit": the focus goes there afterwards.
 */
export function useCancelEmailChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<void>('/auth/email/confirmation', { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_KEY }),
  });
}

/** Also cancels a change of email under way: the account is read again. */
export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ACCOUNT_CHANGE,
    mutationFn: (request: ChangePasswordRequest) =>
      apiFetch<void>('/auth/password', { method: 'PATCH', body: request }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ME_KEY }),
  });
}
