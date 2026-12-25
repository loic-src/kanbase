'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { ApiError } from '../../lib/api';
import { AuthCard } from './auth-card';
import { RequestAlert } from './form-errors';
import { useConfirmEmail } from './session';
import { useLinkToken } from './use-link-token';

/** Opened from the email that asks to confirm an address, signed in or not. */
export function ConfirmEmailScreen() {
  const token = useLinkToken();
  return <ConfirmEmailCard key={token} token={token} />;
}

/** The boards, or the sign-in page first when signed out. */
function OpenKanbase() {
  const t = useTranslations('Auth.confirm');
  return (
    <Link
      href="/boards"
      className={buttonVariants({ variant: 'primary', size: 'lg' })}
    >
      {t('open')}
    </Link>
  );
}

function ConfirmEmailCard({ token }: { token: string | null | undefined }) {
  const t = useTranslations('Auth.confirm');
  const { mutate, data, error } = useConfirmEmail();

  // The click in the email is enough. Sending it twice does no harm: the API
  // gives the same answer until the link expires.
  useEffect(() => {
    if (token) mutate({ token });
  }, [token, mutate]);

  if (data)
    return (
      <AuthCard
        title={t('doneTitle')}
        subtitle={
          <output className="wrap-anywhere">
            {t('done', { email: data.email })}
          </output>
        }
      >
        <OpenKanbase />
      </AuthCard>
    );
  if (token === null || (error instanceof ApiError && error.status === 400))
    return (
      <AuthCard title={t('refusedTitle')} subtitle={t('refused')}>
        <OpenKanbase />
      </AuthCard>
    );
  if (error && token)
    return (
      <AuthCard title={t('title')} subtitle={t('failed')}>
        <RequestAlert error={error} />
        <Button variant="primary" size="lg" onClick={() => mutate({ token })}>
          {t('retry')}
        </Button>
      </AuthCard>
    );
  return <AuthCard title={t('title')} subtitle={t('busy')} />;
}
