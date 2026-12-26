'use client';

import type { RegisterRequest } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { TextField } from '../../components/ui/text-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useHydrated } from '../../lib/use-hydrated';
import { RequestAlert, useFieldMessage } from './form-errors';
import { useSignUp } from './session';
import { useAuthForm } from './use-auth-form';
import { validateSignUp } from './validation';

export function SignUpForm({
  onSuccess,
  initialEmail = '',
  loginHref,
}: {
  onSuccess: () => void;
  initialEmail?: string;
  /** The sign-in page, for an address that has an account. */
  loginHref?: string;
}) {
  const t = useTranslations('Auth');
  const message = useFieldMessage(loginHref);
  const signUp = useSignUp();
  const hydrated = useHydrated();
  const { fail, clear } = useFailureToast();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
    { firstName: '', lastName: '', email: initialEmail, password: '' },
    validateSignUp,
    ['firstName', 'lastName', 'email', 'password'],
  );
  const [failure, setFailure] = useState<unknown>(null);

  function submit(event: FormEvent) {
    if (!validateAll(event)) return;
    send({
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      password: values.password,
    });
  }

  function send(request: RegisterRequest) {
    setFailure(null);
    signUp.mutate(request, {
      onSuccess: () => {
        clear('signup');
        onSuccess();
      },
      onError: (error) => {
        // No network, server down: nothing wrong with what was typed.
        if (isTechnicalError(error)) {
          fail('signup', () => send(request));
          return;
        }
        clear('signup');
        if (error instanceof ApiError && error.status === 409) {
          setServerError('email', { key: 'emailTaken' });
        } else if (error instanceof ApiError && error.status === 400) {
          // The other fields follow the API's rules exactly: only an
          // email the client found valid can still be refused.
          setServerError('email', { key: 'emailInvalid' });
        } else {
          setFailure(error);
        }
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
      {failure !== null && <RequestAlert error={failure} />}
      <div className="grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
        <TextField
          {...field('firstName')}
          label={t('fields.firstName')}
          autoComplete="given-name"
          size="lg"
          error={message(errors.firstName)}
        />
        <TextField
          {...field('lastName')}
          label={t('fields.lastName')}
          autoComplete="family-name"
          size="lg"
          error={message(errors.lastName)}
        />
      </div>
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
        autoComplete="new-password"
        size="lg"
        hint={t('fields.passwordHint')}
        error={message(errors.password)}
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        busy={signUp.isPending}
        disabled={!hydrated}
      >
        {signUp.isPending ? t('signup.busy') : t('signup.submit')}
      </Button>
    </form>
  );
}
