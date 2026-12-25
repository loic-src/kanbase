'use client';

import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validatePasswordChange } from '../auth/validation';
import { AccountForm } from './account-form';
import { useChangePassword } from './queries';
import { useAccountSave } from './use-account-save';

/** Changes the password; the current one confirms it. */
export function PasswordForm({
  email,
  onClose,
}: {
  email: string;
  onClose: () => void;
}) {
  const t = useTranslations('Account');
  const message = useFieldMessage();
  const { values, errors, field, validateAll, setServerError } = useAuthForm(
    { currentPassword: '', newPassword: '' },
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
      onSaved: onClose,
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
    <AccountForm
      failure={failure}
      busy={busy}
      disabled={waiting}
      onSubmit={submit}
      onClose={onClose}
    >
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
        autoFocus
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
      <p className="flex items-start gap-2 rounded-md bg-column px-3 py-2.5 text-sm/5 font-medium">
        <Info
          aria-hidden
          strokeWidth={1.75}
          className="mt-0.5 size-4 shrink-0 text-brand-text"
        />
        {t('otherDevices')}
      </p>
    </AccountForm>
  );
}
