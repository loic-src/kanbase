'use client';

import type { ForgotPasswordRequest } from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/text-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useHydrated } from '../../lib/use-hydrated';
import { RequestAlert, useFieldMessage } from './form-errors';
import { useForgotPassword } from './session';
import { useAuthForm } from './use-auth-form';
import { useRequestFailure } from './use-request-failure';
import { validateForgotPassword } from './validation';

export function ForgotPasswordForm({
  initialEmail,
  onSent,
}: {
  /** The address to correct, when coming back to the form. */
  initialEmail: string;
  onSent: (email: string) => void;
}) {
  const t = useTranslations('Auth');
  const locale = useLocale();
  const message = useFieldMessage();
  const forgot = useForgotPassword();
  const hydrated = useHydrated();
  const { fail, clear } = useFailureToast();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
    { email: initialEmail },
    validateForgotPassword,
    ['email'],
  );
  const { failure, waiting, show, hide } = useRequestFailure();

  function submit(event: FormEvent) {
    if (!validateAll(event)) return;
    send({ email: values.email.trim(), locale });
  }

  function send(request: ForgotPasswordRequest) {
    hide();
    forgot.mutate(request, {
      onSuccess: () => {
        clear('forgotPassword');
        onSent(request.email);
      },
      onError: (error) => {
        if (isTechnicalError(error)) {
          fail('forgotPassword', () => send(request));
          return;
        }
        clear('forgotPassword');
        // Only an email the client found valid can still be refused.
        if (error instanceof ApiError && error.status === 400) {
          setServerError('email', { key: 'emailInvalid' });
          return;
        }
        show(error);
      },
    });
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      {failure !== null && <RequestAlert error={failure} />}
      <TextField
        {...field('email')}
        label={t('fields.email')}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={t('fields.emailPlaceholder')}
        size="lg"
        error={message(errors.email)}
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        busy={forgot.isPending}
        disabled={!hydrated || waiting}
      >
        {forgot.isPending ? t('forgot.busy') : t('forgot.submit')}
      </Button>
    </form>
  );
}
