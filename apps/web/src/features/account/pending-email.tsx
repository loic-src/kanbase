'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '../../components/ui/button';
import { Info } from '../../components/ui/info';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useCancelEmailChange } from './queries';
import { useSendLink } from './use-send-link';

/** The new email, under the current one until its link is opened. */
export function PendingEmail({
  email,
  onCanceled,
}: {
  email: string;
  onCanceled: () => void;
}) {
  const t = useTranslations('Account');
  const { send, sending } = useSendLink();
  const canceling = useCancelEmailChange();
  const { fail, clear } = useFailureToast();

  // Not mutate's callbacks: they are dropped once this block is gone, which
  // is what canceling does.
  async function cancel() {
    try {
      await canceling.mutateAsync();
    } catch {
      fail('emailChangeCancel', () => void cancel());
      return;
    }
    clear('emailChangeCancel');
    onCanceled();
  }

  return (
    <Info icon={Mail}>
      <p className="font-semibold">{email}</p>
      <p>{t('pendingEmail')}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          busy={sending}
          disabled={canceling.isPending}
          onClick={() => send(email)}
        >
          {t('sendLink')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="not-disabled:hover:bg-brand-text/15"
          aria-label={t('cancelChange')}
          busy={canceling.isPending}
          onClick={() => void cancel()}
        >
          {t('cancel')}
        </Button>
      </div>
    </Info>
  );
}
