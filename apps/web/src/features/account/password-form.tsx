'use client';

import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { PasswordField } from '../../components/ui/password-field';
import { RequestAlert, useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validatePasswordChange } from '../auth/validation';
import { useChangePassword } from './queries';
import { useAccountSave } from './use-account-save';

const EMPTY = { currentPassword: '', newPassword: '' };

/** Changes the password; the current one confirms it. */
export function PasswordForm({ email }: { email: string }) {
  const t = useTranslations('Account');
  const message = useFieldMessage();
  const { values, errors, field, validateAll, setServerError, reset } =
    useAuthForm(
      EMPTY,
      validatePasswordChange,
      ['currentPassword', 'newPassword'],
      { checkUntouched: false },
    );
  const { send, failure, busy, waiting } = useAccountSave(
    useChangePassword(),
    'accountPassword',
    {
      values,
      saved: t('passwordSaved'),
      onSaved: () => reset(EMPTY),
      onRefused: ({ status }) => {
        if (status !== 403) return false;
        setServerError('currentPassword', { key: 'wrongPassword' });
        return true;
      },
    },
  );

  function submit(event: FormEvent) {
    if (validateAll(event)) send(values);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {failure !== null && <RequestAlert error={failure} />}
      {/* Tells a password manager which entry to update. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <PasswordField
        {...field('currentPassword')}
        readOnly={busy}
        label={t('currentPassword')}
        autoComplete="current-password"
        error={message(errors.currentPassword)}
      />
      <PasswordField
        {...field('newPassword')}
        readOnly={busy}
        label={t('newPassword')}
        autoComplete="new-password"
        error={message(errors.newPassword)}
      />
      <Button
        type="submit"
        variant="primary"
        busy={busy}
        disabled={waiting}
        className="self-end"
      >
        {t('passwordSubmit')}
      </Button>
    </form>
  );
}
