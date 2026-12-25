'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { AuthCard, authLink } from './auth-card';
import { ForgotPasswordForm } from './forgot-password-form';
import { ResetPasswordForm } from './reset-password-form';

function BackToLogin() {
  const t = useTranslations('Auth');
  return (
    <Link href="/login" className={authLink}>
      {t('forgot.backToLogin')}
    </Link>
  );
}

export function ForgotPasswordScreen() {
  const t = useTranslations('Auth.forgot');
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (sentTo === null)
    return (
      <AuthCard
        title={t('title')}
        subtitle={t('subtitle')}
        footer={<BackToLogin />}
      >
        <ForgotPasswordForm onSent={setSentTo} />
      </AuthCard>
    );
  return (
    <AuthCard
      title={t('sentTitle')}
      subtitle={
        <output className="wrap-anywhere">
          {t.rich('sent', {
            address: sentTo,
            email: (chunks) => (
              <strong className="font-semibold text-ink">{chunks}</strong>
            ),
          })}
        </output>
      }
      footer={<BackToLogin />}
    >
      <p className="text-sm text-ink-muted">
        {t.rich('nothing', {
          again: (chunks) => (
            <button
              type="button"
              className={cn(authLink, 'cursor-pointer')}
              onClick={() => setSentTo(null)}
            >
              {chunks}
            </button>
          ),
        })}
      </p>
    </AuthCard>
  );
}

function onHashChange(changed: () => void) {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
}

const tokenInAddress = () =>
  new URLSearchParams(window.location.hash.slice(1)).get('token');

/** The email's link carries its token after the #, which no server receives. */
export function ResetPasswordScreen() {
  // Undefined in the page the server sends, null when the address has none.
  const token = useSyncExternalStore(
    onHashChange,
    tokenInAddress,
    () => undefined,
  );
  // Another link opened in this tab only changes the #: start over.
  return <ResetPasswordCard key={token} token={token} />;
}

function ResetPasswordCard({ token }: { token: string | null | undefined }) {
  const t = useTranslations('Auth.reset');
  const [outcome, setOutcome] = useState<'done' | 'refused' | null>(null);

  if (outcome === 'done')
    return (
      <AuthCard title={t('doneTitle')} subtitle={t('done')}>
        <Link
          href="/login"
          className={buttonVariants({ variant: 'primary', size: 'lg' })}
        >
          {t('signIn')}
        </Link>
      </AuthCard>
    );
  if (outcome === 'refused' || token === null)
    return (
      <AuthCard
        title={t('refusedTitle')}
        subtitle={t('refused')}
        footer={<BackToLogin />}
      >
        <Link
          href="/forgot-password"
          className={buttonVariants({ variant: 'primary', size: 'lg' })}
        >
          {t('askAgain')}
        </Link>
      </AuthCard>
    );
  return (
    <AuthCard
      title={t('title')}
      subtitle={t('subtitle')}
      footer={<BackToLogin />}
    >
      <ResetPasswordForm
        token={token}
        onDone={() => setOutcome('done')}
        onRefused={() => setOutcome('refused')}
      />
    </AuthCard>
  );
}
