'use client';

import { useTranslations } from 'next-intl';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useSendConfirmation } from '../auth/session';

/** Sends the link that confirms an address again, and says how it went. */
export function useSendLink() {
  const t = useTranslations();
  const sending = useSendConfirmation();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();

  /** `email` is where the API sends it: only to say so. */
  function send(email: string) {
    sending.mutate(undefined, {
      onSuccess: () => {
        clear('sendConfirmation');
        notify(t('ConfirmEmail.sent', { email }));
      },
      onError: (error) => {
        if (isTechnicalError(error)) {
          fail('sendConfirmation', () => send(email));
          return;
        }
        clear('sendConfirmation');
        const { key, values } = describeError(error);
        notify(t(key, values));
      },
    });
  }

  return { send, sending: sending.isPending };
}
