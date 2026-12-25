'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, buttonVariants } from '../../components/ui/button';
import { useMe } from '../auth/session';
import { useSendLink } from './use-send-link';

/**
 * Above the signed-in pages until the user's address is confirmed. Nothing
 * waits for it. Asks again when the tab comes back: the link is often opened
 * in another one.
 */
export function ConfirmEmailBanner() {
  const t = useTranslations();
  const pathname = usePathname();
  const { data: user } = useMe({ refetchOnWindowFocus: 'always' });
  const { send, sending } = useSendLink();

  // Missing for a few minutes at each deployment that adds it: say nothing.
  if (user?.emailVerified !== false) return null;
  const { email } = user;

  return (
    <section
      aria-label={t('ConfirmEmail.title')}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-brand-text/35 bg-brand-text/10 px-6 py-1.5 text-sm/5 text-ink max-[480px]:px-4"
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
      <div className="flex items-center gap-1.5 max-[480px]:ml-6">
        <Button size="sm" busy={sending} onClick={() => send(email)}>
          {t('ConfirmEmail.send')}
        </Button>
        {pathname !== '/account' && (
          <Link
            href="/account"
            className={buttonVariants({
              variant: 'ghost',
              size: 'sm',
              className: 'not-disabled:hover:bg-brand-text/15',
            })}
          >
            {t('ConfirmEmail.change')}
          </Link>
        )}
      </div>
    </section>
  );
}
