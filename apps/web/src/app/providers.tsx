'use client';

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { sessionLostRedirect } from '../features/auth/redirect';
import { ApiError } from '../lib/api';

/** Retrying cannot fix a refusal (4xx): only server or network failures. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < 500) return false;
  return failureCount < 2;
}

export function Providers({ children }: { children: ReactNode }) {
  // One client per browser session; useState keeps it across re-renders.
  const [queryClient] = useState(() => {
    // A 401 means the session is gone (expired, signed out elsewhere):
    // forget this user's data and sign in again, then come back here.
    const onError = (error: unknown) => {
      const target = sessionLostRedirect(
        error,
        window.location.pathname,
        window.location.search,
      );
      if (target === null) return;
      client.clear();
      window.location.assign(target);
    };
    const client = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          retry: shouldRetry,
          refetchOnWindowFocus: false,
        },
      },
    });
    return client;
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
