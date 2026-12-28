'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, buttonVariants } from '../../components/ui/button';
import { useMe } from '../auth/session';
import { useSendLink } from './use-send-link';

/**
 * A thin line above the signed-in pages until the user's address is
 * confirmed. Nothing waits for it. Asks again when the tab comes back: the
 * link is often opened in another one.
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
      className="flex flex-wrap items-center gap-x-4 border-b border-line bg-card px-6 py-1 text-[13px]/5 text-ink-muted max-[480px]:px-4 xl:justify-center"
    >
      <p className="flex min-w-0 items-start gap-2 py-1">
        <Mail
          aria-hidden
          strokeWidth={1.75}
          className="mt-0.5 size-4 shrink-0 text-brand-text"
        />
        <span className="min-w-0 wrap-anywhere">
          {t.rich('ConfirmEmail.text', {
            address: email,
            email: (chunks) => (
              <strong className="font-semibold text-ink">{chunks}</strong>
            ),
          })}
        </span>
      </p>
      <div className="flex items-center gap-2 max-xl:ml-6">
        <Button variant="link" busy={sending} onClick={() => send(email)}>
          {t('ConfirmEmail.send')}
        </Button>
        {pathname !== '/account' && (
          <>
            <span aria-hidden>·</span>
            <Link
              href="/account"
              className={buttonVariants({ variant: 'link' })}
            >
              {t('ConfirmEmail.change')}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
