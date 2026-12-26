'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { TextField } from '../../components/ui/text-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useHydrated } from '../../lib/use-hydrated';
import { cn } from '../../lib/utils';
import { authLink } from './auth-card';
import { RequestAlert, useFieldMessage } from './form-errors';
import { useLogin } from './session';
import { useAuthForm } from './use-auth-form';
import { useRequestFailure } from './use-request-failure';
import { validateLogin } from './validation';

export function LoginForm({
  onSuccess,
  initialEmail = '',
}: {
  onSuccess: () => void;
  initialEmail?: string;
}) {
  const t = useTranslations('Auth');
  const message = useFieldMessage();
  const login = useLogin();
  const hydrated = useHydrated();
  const { fail, clear } = useFailureToast();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
    { email: initialEmail, password: '' },
    validateLogin,
    ['email', 'password'],
  );
  const { failure, waiting, show, hide } = useRequestFailure();

  function submit(event: FormEvent) {
    if (!validateAll(event)) return;
    send({ email: values.email.trim(), password: values.password });
  }

  function send(credentials: { email: string; password: string }) {
    hide();
    login.mutate(credentials, {
      onSuccess: () => {
        clear('login');
        onSuccess();
      },
      onError: (error) => {
        // No network, server down: nothing wrong with what was typed.
        if (isTechnicalError(error)) {
          fail('login', () => send(credentials));
          return;
        }
        clear('login');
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
    // Before the scripts load, the browser would send the form by itself, the
    // password in the address: the button waits, and post keeps it out anyway.
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      {failure !== null &&
        (failure instanceof ApiError && failure.status === 401 ? (
          <Alert>{t('errors.invalidCredentials')}</Alert>
        ) : (
          <RequestAlert error={failure} />
        ))}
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
      {/* On the label's line, but after the field: Tab goes from the email
          straight to the password. */}
      <div className="relative">
        <PasswordField
          {...field('password')}
          label={t('fields.password')}
          autoComplete="current-password"
          size="lg"
          error={message(errors.password)}
        />
        <Link
          href="/forgot-password"
          className={cn(authLink, 'absolute top-0 right-0 text-xs')}
        >
          {t('login.forgotLink')}
        </Link>
      </div>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        busy={login.isPending}
        disabled={!hydrated || waiting}
      >
        {login.isPending ? t('login.busy') : t('login.submit')}
      </Button>
    </form>
  );
}
