'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '../../components/ui/button';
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
    <div className="flex flex-col gap-1 rounded-md bg-column px-3 py-2 text-sm/5">
      <p className="flex items-start gap-2">
        <Mail
          aria-hidden
          strokeWidth={1.75}
          className="mt-0.5 size-4 shrink-0 text-brand-text"
        />
        <span className="min-w-0 wrap-anywhere">
          {t.rich('pendingEmail', {
            address: email,
            email: (chunks) => (
              <strong className="font-semibold">{chunks}</strong>
            ),
          })}
        </span>
      </p>
      <div className="ml-4 flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="text-brand-text"
          busy={sending}
          disabled={canceling.isPending}
          onClick={() => send(email)}
        >
          {t('sendLink')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('cancelChange')}
          busy={canceling.isPending}
          onClick={() => void cancel()}
        >
          {t('cancel')}
        </Button>
      </div>
    </div>
  );
}
