'use client';

import type { UseMutationResult } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast, type FailureId } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useRequestFailure } from '../auth/use-request-failure';

/**
 * Sends one block of the account page. Saved: a message says so. No network,
 * server down: a toast with Retry, gone once the page is left (it would keep
 * a password otherwise). Refused: `onRefused` puts it on its field and
 * returns true, else it is `failure`, shown above the fields.
 */
export function useAccountSave<Answer, Request>(
  mutation: UseMutationResult<Answer, Error, Request>,
  id: FailureId,
  {
    saved,
    onSaved,
    onRefused,
  }: {
    saved: string;
    onSaved?: (answer: Answer) => void;
    onRefused?: (error: ApiError) => boolean;
  },
) {
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const { failure, waiting, show, hide } = useRequestFailure();
  useEffect(() => () => clear(id), [clear, id]);

  function send(request: Request) {
    hide();
    mutation.mutate(request, {
      onSuccess: (answer) => {
        clear(id);
        notify(saved);
        onSaved?.(answer);
      },
      onError: (error) => {
        if (isTechnicalError(error)) {
          fail(id, () => send(request));
          return;
        }
        clear(id);
        if (error instanceof ApiError && onRefused?.(error)) return;
        show(error);
      },
    });
  }

  return { send, failure, waiting, busy: mutation.isPending };
}
