'use client';

import type { User } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ApiError } from '../../lib/api';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { ME_KEY, useSendConfirmation } from '../auth/session';

/** Sends the link that confirms an address again, and says how it went. */
export function useSendLink() {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const sending = useSendConfirmation();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();

  /**
   * `email` is where the API sends it. Not mutate's callbacks: they are
   * dropped once what asked for the link is gone, as when nothing is left to
   * confirm.
   */
  async function sendTo(email: string) {
    try {
      await sending.mutateAsync();
    } catch (error) {
      if (isTechnicalError(error)) {
        fail('sendConfirmation', () => void sendTo(email));
        return;
      }
      clear('sendConfirmation');
      if (error instanceof ApiError && error.status === 409) {
        notify(t('ConfirmEmail.taken', { email }));
        return;
      }
      const { key, values } = describeError(error);
      notify(t(key, values));
      return;
    }
    clear('sendConfirmation');
    // Nothing leaves for a change expired, or an address confirmed elsewhere;
    // it leaves for another address when that is what now waits.
    const user = queryClient.getQueryData<User>(ME_KEY);
    const waiting =
      user?.pendingEmail ?? (user?.emailVerified ? null : user?.email);
    notify(
      waiting
        ? t('ConfirmEmail.sent', { email: waiting })
        : t('ConfirmEmail.gone', { email }),
    );
  }

  const send = (email: string) => void sendTo(email);

  return { send, sending: sending.isPending };
}
