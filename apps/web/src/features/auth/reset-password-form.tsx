'use client';

import type { ResetPasswordRequest } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { RequestAlert, useFieldMessage } from './form-errors';
import { useResetPassword } from './session';
import { useAuthForm } from './use-auth-form';
import { useRequestFailure } from './use-request-failure';
import { validateResetPassword } from './validation';

export function ResetPasswordForm({
  token,
  onDone,
  onRefused,
}: {
  /** From the address; undefined until the page's scripts run. */
  token: string | undefined;
  onDone: () => void;
  /** The link has expired or was already used. */
  onRefused: () => void;
}) {
  const t = useTranslations('Auth');
  const message = useFieldMessage();
  const reset = useResetPassword();
  const { fail, clear } = useFailureToast();
  const { values, errors, field, validateAll } = useAuthForm(
    { password: '' },
    validateResetPassword,
    ['password'],
  );
  const { failure, waiting, show, hide } = useRequestFailure();

  function submit(event: FormEvent) {
    if (!validateAll(event) || token === undefined) return;
    send({ token, password: values.password });
  }

  function send(request: ResetPasswordRequest) {
    hide();
    reset.mutate(request, {
      onSuccess: () => {
        clear('resetPassword');
        onDone();
      },
      onError: (error) => {
        if (isTechnicalError(error)) {
          fail('resetPassword', () => send(request));
          return;
        }
        clear('resetPassword');
        // The password follows the API's rules exactly: only the link can
        // still be refused.
        if (error instanceof ApiError && error.status === 400) onRefused();
        else show(error);
      },
    });
  }

  return (
    // See LoginForm: post, and a button that waits for the scripts.
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      {failure !== null && <RequestAlert error={failure} />}
      <PasswordField
        {...field('password')}
        label={t('fields.newPassword')}
        autoComplete="new-password"
        size="lg"
        hint={t('fields.passwordHint')}
        error={message(errors.password)}
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        busy={reset.isPending}
        disabled={token === undefined || waiting}
      >
        {reset.isPending ? t('reset.busy') : t('reset.submit')}
      </Button>
    </form>
  );
}
