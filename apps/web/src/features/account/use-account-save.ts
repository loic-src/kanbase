'use client';

import type { UseMutationResult } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast, type FailureId } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useRequestFailure } from '../auth/use-request-failure';

/**
 * Sends one form of the account page. Saved: a message says so. No network,
 * server down: a toast with Retry, gone once the form is edited (it would send
 * the old input) or closed (it would keep a password). Refused: `onRefused`
 * puts it on its field and returns true, else it is `failure`, shown above
 * the fields.
 */
export function useAccountSave<Answer, Request>(
  mutation: UseMutationResult<Answer, Error, Request>,
  id: FailureId,
  {
    values,
    saved,
    onSaved,
    onRefused,
  }: {
    /** What the form holds: Retry goes away as soon as it changes. */
    values: unknown;
    saved: string | ((answer: Answer) => string);
    onSaved: () => void;
    onRefused?: (error: ApiError) => boolean;
  },
) {
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const { failure, waiting, show, hide } = useRequestFailure();
  // Retry sends what was typed when it failed: never once that has changed,
  // nor once the form is closed.
  useEffect(() => () => clear(id), [clear, id, values]);

  function send(request: Request) {
    hide();
    mutation.mutate(request, {
      onSuccess: (answer) => {
        clear(id);
        notify(typeof saved === 'function' ? saved(answer) : saved);
        onSaved();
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
