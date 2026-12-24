'use client';

import type { User } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/text-field';
import { RequestAlert, useFieldMessage } from '../auth/form-errors';
import { useAuthForm } from '../auth/use-auth-form';
import { validateProfile } from '../auth/validation';
import { useUpdateProfile } from './queries';
import { useAccountSave } from './use-account-save';

/** Changes the first and last names. */
export function ProfileForm({ user }: { user: User }) {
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
    { values, saved: t('nameSaved') },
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
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {failure !== null && <RequestAlert error={failure} />}
      <div className="grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
        <TextField
          {...field('firstName')}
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
      <Button
        type="submit"
        variant="primary"
        busy={busy}
        disabled={unchanged}
        className="self-end"
      >
        {t('nameSubmit')}
      </Button>
    </form>
  );
}
