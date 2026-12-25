'use client';

import type { User } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { TextField } from '../../components/ui/text-field';
import { useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validateEmailChange } from '../auth/validation';
import { AccountForm } from './account-form';
import { useChangeEmail } from './queries';
import { useAccountSave } from './use-account-save';

/**
 * Changes the email used to sign in, given the current password. The new one
 * first has to be confirmed, unless the current one never was.
 */
export function EmailForm({
  user,
  onClose,
}: {
  user: User;
  onClose: () => void;
}) {
  const t = useTranslations('Account');
  const message = useFieldMessage();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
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
      // The API online may be older for a few minutes: no pendingEmail yet.
      saved: ({ pendingEmail }) =>
        pendingEmail
          ? t('emailPending', { email: pendingEmail })
          : t('emailSaved'),
      onSaved: onClose,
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
    <AccountForm
      failure={failure}
      busy={busy}
      disabled={unchanged || waiting}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        {...field('email')}
        autoFocus
        readOnly={busy}
        label={t('newEmail')}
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
    </AccountForm>
  );
}
