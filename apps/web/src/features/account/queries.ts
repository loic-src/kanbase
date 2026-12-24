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

/** Marks the changes below, so the page knows one is being sent. */
export const ACCOUNT_CHANGE = ['account'];

/** A change that answers the user: the sidebar shows it at once. */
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
    },
  });
}

export const useUpdateProfile = () =>
  useUserChange<UpdateProfileRequest>('/auth/me');

export const useChangeEmail = () =>
  useUserChange<ChangeEmailRequest>('/auth/email');

export function useChangePassword() {
  return useMutation({
    mutationKey: ACCOUNT_CHANGE,
    mutationFn: (request: ChangePasswordRequest) =>
      apiFetch<void>('/auth/password', { method: 'PATCH', body: request }),
  });
}
