'use client';

import type { AuthCredentials, RegisterRequest, User } from '@kanbase/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

export const ME_KEY = ['me'] as const;

/** The signed-in user, or an ApiError 401. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => apiFetch<User>('/auth/me', { signal }),
    retry: false,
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

/** Signs out, then forgets everything cached for this user. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => queryClient.clear(),
  });
}
