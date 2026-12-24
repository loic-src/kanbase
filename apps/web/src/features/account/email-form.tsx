'use client';

import type { User } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { TextField } from '../../components/ui/text-field';
import { RequestAlert, useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validateEmailChange } from '../auth/validation';
import { useChangeEmail } from './queries';
import { useAccountSave } from './use-account-save';

/** Changes the email used to sign in; the current password confirms it. */
export function EmailForm({ user }: { user: User }) {
  const t = useTranslations('Account');
  const message = useFieldMessage();
  const { values, errors, field, validateAll, setServerError, reset } =
    useAuthForm(
      { email: user.email, currentPassword: '' },
      validateEmailChange,
      ['email', 'currentPassword'],
      { checkUntouched: false },
    );
  const { send, failure, busy, waiting } = useAccountSave(
    useChangeEmail(),
    'accountEmail',
    {
      values,
      saved: t('emailSaved'),
      onSaved: ({ email }) => reset({ email, currentPassword: '' }),
      onRefused: ({ status }) => {
        if (status === 403) {
          setServerError('currentPassword', { key: 'wrongPassword' });
        } else if (status === 409) {
          setServerError('email', { key: 'emailUsed' });
        } else if (status === 400) {
          // Only an email the client found valid can still be refused.
          setServerError('email', { key: 'emailInvalid' });
        } else return false;
        return true;
      },
    },
  );
  const email = values.email.trim();
  // The API lowercases emails: another case is the same address.
  const unchanged = email.toLowerCase() === user.email.toLowerCase();

  function submit(event: FormEvent) {
    if (validateAll(event)) {
      send({ email, currentPassword: values.currentPassword });
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {failure !== null && <RequestAlert error={failure} />}
      <TextField
        {...field('email')}
        readOnly={busy}
        label={t('email')}
        type="email"
        inputMode="email"
        autoComplete="email"
        error={message(errors.email)}
      />
      <PasswordField
        {...field('currentPassword')}
        readOnly={busy}
        label={t('currentPassword')}
        autoComplete="current-password"
        error={message(errors.currentPassword)}
      />
      <Button
        type="submit"
        variant="primary"
        busy={busy}
        disabled={unchanged || waiting}
        className="self-end"
      >
        {t('emailSubmit')}
      </Button>
    </form>
  );
}
