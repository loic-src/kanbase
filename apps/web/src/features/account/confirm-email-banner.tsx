'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, buttonVariants } from '../../components/ui/button';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useMe, useSendConfirmation } from '../auth/session';

/**
 * Above the signed-in pages until the user's address is confirmed. Nothing
 * waits for it. Asks again when the tab comes back: the link is often opened
 * in another one.
 */
export function ConfirmEmailBanner() {
  const t = useTranslations();
  const pathname = usePathname();
  const { data: user } = useMe({ refetchOnWindowFocus: 'always' });
  const sending = useSendConfirmation();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();

  // Missing for a few minutes at each deployment that adds it: say nothing.
  if (user?.emailVerified !== false) return null;
  const { email } = user;

  function send() {
    sending.mutate(undefined, {
      onSuccess: () => {
        clear('sendConfirmation');
        notify(t('ConfirmEmail.sent', { email }));
      },
      onError: (error) => {
        if (isTechnicalError(error)) {
          fail('sendConfirmation', send);
          return;
        }
        clear('sendConfirmation');
        const { key, values } = describeError(error);
        notify(t(key, values));
      },
    });
  }

  return (
    <section
      aria-label={t('ConfirmEmail.title')}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-column px-6 py-1.5 text-sm/5 text-ink max-[480px]:px-4"
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 py-1">
        <Mail
          aria-hidden
          strokeWidth={1.75}
          className="mt-0.5 size-4 shrink-0 text-brand-text"
        />
        <span className="min-w-0 wrap-anywhere">
          {t.rich('ConfirmEmail.text', {
            address: email,
            email: (chunks) => (
              <strong className="font-semibold">{chunks}</strong>
            ),
          })}
        </span>
      </p>
      <div className="flex items-center gap-1 max-[480px]:-ml-2">
        <Button
          variant="ghost"
          size="sm"
          className="text-brand-text"
          busy={sending.isPending}
          onClick={send}
        >
          {t('ConfirmEmail.send')}
        </Button>
        {pathname !== '/account' && (
          <Link
            href="/account"
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            {t('ConfirmEmail.change')}
          </Link>
        )}
      </div>
    </section>
  );
}
