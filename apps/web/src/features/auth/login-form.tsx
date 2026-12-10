'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { TextField } from '../../components/ui/text-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { RequestAlert, useFieldMessage } from './form-errors';
import { useLogin } from './session';
import { useAuthForm } from './use-auth-form';
import { validateLogin } from './validation';

export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const t = useTranslations('Auth');
  const message = useFieldMessage();
  const login = useLogin();
  const { fail, clear } = useFailureToast();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
    { email: '', password: '' },
    validateLogin,
    ['email', 'password'],
  );
  const [failure, setFailure] = useState<unknown>(null);
  // After a 429, the button waits as long as the API asked.
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);

  useEffect(() => {
    if (blockedUntil === null) return;
    const timer = setTimeout(() => {
      setBlockedUntil(null);
      setFailure(null);
    }, blockedUntil - Date.now());
    return () => clearTimeout(timer);
  }, [blockedUntil]);

  function submit(event: FormEvent) {
    if (!validateAll(event)) return;
    send({ email: values.email.trim(), password: values.password });
  }

  function send(credentials: { email: string; password: string }) {
    setFailure(null);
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
        setFailure(error);
        // A wait already over (0) disables nothing: the alert just stays.
        if (error instanceof ApiError && error.retryAfter) {
          setBlockedUntil(Date.now() + error.retryAfter * 1000);
        }
      },
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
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
      <PasswordField
        {...field('password')}
        label={t('fields.password')}
        autoComplete="current-password"
        size="lg"
        error={message(errors.password)}
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        busy={login.isPending}
        disabled={blockedUntil !== null}
      >
        {login.isPending ? t('login.busy') : t('login.submit')}
      </Button>
    </form>
  );
}
