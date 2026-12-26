'use client';

import type {
  AuthCredentials,
  ConfirmedEmail,
  ConfirmEmailRequest,
  ForgotPasswordRequest,
  RegisterRequest,
  ResetPasswordRequest,
  User,
} from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '../../lib/api';
import { hardNavigate } from '../../lib/navigate';
import { BOARDS_KEY } from '../boards/queries';

export const ME_KEY = ['me'] as const;

/**
 * The signed-in user, or an ApiError 401. With `enabled: false` nothing is
 * asked, but a user set by signing in still shows up.
 */
export function useMe({
  enabled = true,
  refetchOnWindowFocus,
}: { enabled?: boolean; refetchOnWindowFocus?: 'always' } = {}) {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => apiFetch<User>('/auth/me', { signal }),
    retry: false,
    enabled,
    refetchOnWindowFocus,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: AuthCredentials) =>
      apiFetch<User>('/auth/login', { method: 'POST', body: credentials }),
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: RegisterRequest) =>
      apiFetch<User>('/auth/register', { method: 'POST', body: request }),
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (request: ForgotPasswordRequest) =>
      apiFetch<void>('/auth/forgot-password', {
        method: 'POST',
        body: request,
      }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (request: ResetPasswordRequest) =>
      apiFetch<void>('/auth/reset-password', { method: 'POST', body: request }),
  });
}

/** Confirms the address of the link's account, whoever is signed in here. */
export function useConfirmEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ConfirmEmailRequest) =>
      apiFetch<ConfirmedEmail>('/auth/email/confirm', {
        method: 'POST',
        body: request,
      }),
    onSuccess: () => {
      // Shared boards show their members' addresses.
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY });
      return queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

/**
 * Sends the signed-in user a new link to confirm their address, or the new
 * one. Reads the account again: there may be nothing left to confirm.
 */
export function useSendConfirmation() {
  const queryClient = useQueryClient();
  const reload = () => queryClient.invalidateQueries({ queryKey: ME_KEY });
  return useMutation({
    mutationFn: () =>
      apiFetch<void>('/auth/email/confirmation', { method: 'POST' }),
    onSuccess: reload,
    // 409: another account took the address, the change is canceled.
    onError: (error) =>
      error instanceof ApiError && error.status === 409 ? reload() : undefined,
  });
}

/**
 * Signs out, then loads the sign-in page (or `to`) afresh: a full load drops
 * everything cached for this user. (Clearing the cache in place would make
 * the page still shown fetch again, get a 401 and come back as `next`.)
 * A 401 means the session had already expired: signed out all the same.
 */
export function useLogout(to = '/login') {
  return useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    meta: { signOut: true },
    onSuccess: () => hardNavigate(to),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        hardNavigate(to);
      }
    },
  });
}
