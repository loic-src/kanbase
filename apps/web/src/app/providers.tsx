'use client';

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from '../components/ui/toast';
import { sessionLostRedirect } from '../features/auth/redirect';
import { TASKS_KEY } from '../features/tasks/queries';
import { ApiError } from '../lib/api';
import { hardNavigate } from '../lib/navigate';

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
      hardNavigate(target);
    };
    const client = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({
        // Almost any change can touch the tasks (a date, a move, a list's
        // status, a board joined or deleted); not awaited, nobody waits for it.
        onSuccess: (_data, _variables, _context, mutation) => {
          if (mutation.meta?.signOut !== true)
            void client.invalidateQueries({ queryKey: TASKS_KEY });
        },
        // Signing out handles its own 401 (the session was already gone).
        onError: (error, _variables, _context, mutation) => {
          if (mutation.meta?.signOut !== true) onError(error);
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          retry: shouldRetry,
          refetchOnWindowFocus: false,
        },
        // A change is sent even offline: it fails at once, and its toast
        // offers Retry, rather than waiting unseen for the network.
        mutations: { networkMode: 'always' },
      },
    });
    return client;
  });
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
