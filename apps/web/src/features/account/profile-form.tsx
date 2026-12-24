'use client';

import type { User } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { TextField } from '../../components/ui/text-field';
import { useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validateProfile } from '../auth/validation';
import { AccountForm } from './account-form';
import { useUpdateProfile } from './queries';
import { useAccountSave } from './use-account-save';

/** Changes the first and last names. */
export function ProfileForm({
  user,
  onClose,
}: {
  user: User;
  onClose: () => void;
}) {
  const t = useTranslations('Account');
  const ta = useTranslations('Auth.fields');
  const message = useFieldMessage();
  const { values, errors, field, validateAll } = useAuthForm(
    { firstName: user.firstName, lastName: user.lastName },
    validateProfile,
    ['firstName', 'lastName'],
    { checkUntouched: false },
  );
  const { send, failure, busy } = useAccountSave(
    useUpdateProfile(),
    'accountName',
    { values, saved: t('nameSaved'), onSaved: onClose },
  );
  const names = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
  };
  const unchanged =
    names.firstName === user.firstName && names.lastName === user.lastName;

  function submit(event: FormEvent) {
    if (validateAll(event)) send(names);
  }

  return (
    <AccountForm
      failure={failure}
      busy={busy}
      disabled={unchanged}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
        <TextField
          {...field('firstName')}
          autoFocus
          readOnly={busy}
          label={ta('firstName')}
          autoComplete="given-name"
          error={message(errors.firstName)}
        />
        <TextField
          {...field('lastName')}
          readOnly={busy}
          label={ta('lastName')}
          autoComplete="family-name"
          error={message(errors.lastName)}
        />
      </div>
    </AccountForm>
  );
}
