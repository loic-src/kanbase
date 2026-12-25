'use client';

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { AuthCard, authLink } from './auth-card';
import { ForgotPasswordForm } from './forgot-password-form';
import { ResetPasswordForm } from './reset-password-form';
import { useLinkToken } from './use-link-token';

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
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  if (!sent)
    return (
      <AuthCard
        title={t('title')}
        subtitle={t('subtitle')}
        footer={<BackToLogin />}
      >
        <ForgotPasswordForm
          initialEmail={email}
          onSent={(address) => {
            setEmail(address);
            setSent(true);
          }}
        />
      </AuthCard>
    );
  return (
    <AuthCard
      title={t('sentTitle')}
      subtitle={<output>{t('sent')}</output>}
      footer={<BackToLogin />}
    >
      <div className="flex items-center gap-2.5 rounded-md bg-column py-1.5 pr-1.5 pl-3 text-sm/5 font-semibold">
        <Mail
          aria-hidden
          strokeWidth={1.75}
          className="size-4 shrink-0 text-ink-muted"
        />
        <span className="min-w-0 flex-1 wrap-anywhere">{email}</span>
        <Button variant="ghost" size="sm" onClick={() => setSent(false)}>
          {t('edit')}
        </Button>
      </div>
      <p className="text-sm text-ink-muted">{t('nothing')}</p>
    </AuthCard>
  );
}

export function ResetPasswordScreen() {
  const token = useLinkToken();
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
