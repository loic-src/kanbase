'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Alert } from '../../components/ui/alert';
import { describeError } from '../../lib/api-errors';
import type { FieldError } from './validation';

/** Turns a field error into its message (the 409 one links to `loginHref`). */
export function useFieldMessage(
  loginHref = '/login',
): (error?: FieldError) => ReactNode {
  const t = useTranslations('Auth.errors');
  return (error) => {
    if (error === undefined) return undefined;
    if (error.key === 'emailTaken') {
      return (
        <span>
          {t('emailTaken')}{' '}
          <Link href={loginHref} className="text-brand-text underline">
            {t('emailTakenAction')}
          </Link>
        </span>
      );
    }
    if (error.key === 'emailUsed') return t('emailTaken');
    return t(error.key, error.values);
  };
}

/** A failed request the form does not handle itself, in the user's words. */
export function RequestAlert({ error }: { error: unknown }) {
  const t = useTranslations();
  const { key, values } = describeError(error);
  const waiting =
    key === 'Errors.tooManyAttempts' || key === 'Errors.tooManyAttemptsLater';
  return <Alert icon={waiting ? 'clock' : 'error'}>{t(key, values)}</Alert>;
}
