'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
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
  const confirm = useConfirmEmail();
  const { fail, clear } = useFailureToast();
  const [failure, setFailure] = useState<ApiError | null>(null);

  function send() {
    if (!token) return;
    setFailure(null);
    confirm.mutate(
      { token },
      {
        onSuccess: () => clear('confirmEmail'),
        onError: (error) => {
          if (isTechnicalError(error)) fail('confirmEmail', send);
          else setFailure(error as ApiError);
        },
      },
    );
  }

  if (confirm.data)
    return (
      <AuthCard
        title={t('doneTitle')}
        subtitle={
          <output className="wrap-anywhere">
            {t('done', { email: confirm.data.email })}
          </output>
        }
      >
        <OpenKanbase />
      </AuthCard>
    );
  if (token === null || failure?.status === 400)
    return (
      <AuthCard title={t('refusedTitle')} subtitle={t('refused')}>
        <OpenKanbase />
      </AuthCard>
    );
  return (
    <AuthCard title={t('title')} subtitle={t('subtitle')}>
      {failure && <RequestAlert error={failure} />}
      {/* A button, though the link was already clicked: some mail scanners
          open links by themselves, which must not confirm anything. */}
      <Button
        variant="primary"
        size="lg"
        busy={confirm.isPending}
        disabled={token === undefined}
        onClick={send}
      >
        {confirm.isPending ? t('busy') : t('submit')}
      </Button>
    </AuthCard>
  );
}
