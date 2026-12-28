'use client';

import { useIsMutating } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import { Avatar } from '../../components/ui/avatar';
import { ApiError } from '../../lib/api';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { AccountRow } from './account-row';
import { EmailForm } from './email-form';
import { displayName, initials } from './initials';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { PendingEmail } from './pending-email';
import { ACCOUNT_CHANGE } from './queries';

type Row = 'name' | 'email' | 'password';

/** "My account": who is signed in, and one row to change each thing. */
export function AccountPage() {
  const t = useTranslations('Account');
  const { data: user, error } = useMe();
  const [open, setOpen] = useState<Row | null>(null);
  const [justClosed, setJustClosed] = useState<Row | null>(null);
  const editEmail = useRef<HTMLButtonElement>(null);
  const saving = useIsMutating({ mutationKey: ACCOUNT_CHANGE }) > 0;

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = error instanceof ApiError && error.status === 401;
    return (
      <main aria-busy={!error} className="min-h-screen bg-dots p-6">
        {error && !lost && <RequestAlert error={error} />}
      </main>
    );
  }

  const name = displayName(user);
  const hasName = name !== user.email;

  function row(id: Row, editLabel: string, form: ReactNode) {
    return {
      title: t(id),
      editText: t('edit'),
      editLabel,
      editDisabled: saving,
      focusEdit: justClosed === id,
      onEdit: () => {
        setJustClosed(null);
        setOpen(id);
      },
      form: open === id ? form : null,
    };
  }
  function close() {
    setJustClosed(open);
    setOpen(null);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-line bg-paper px-6 py-5">
        <h1 className="m-0 text-2xl/9 font-extrabold tracking-tight">
          {t('title')}
        </h1>
      </div>
      <main className="flex-1 bg-dots px-6 pt-6 pb-10">
        <div className="max-w-160 rounded-lg border border-line bg-card text-ink">
          <div className="flex items-center gap-3 px-6 py-5 max-[480px]:px-4">
            <Avatar personId={user.id} initials={initials(user)} size="lg" />
            <div className="flex min-w-0 flex-col">
              {hasName && (
                <strong className="truncate text-base/6 font-bold">
                  {name}
                </strong>
              )}
              <span className="truncate text-sm/5 text-ink-muted">
                {user.email}
              </span>
            </div>
          </div>
          <AccountRow
            {...row(
              'name',
              t('editName'),
              <ProfileForm user={user} onClose={close} />,
            )}
            value={
              hasName ? (
                name
              ) : (
                <span className="text-ink-muted">{t('noName')}</span>
              )
            }
          />
          <AccountRow
            {...row(
              'email',
              t('editEmail'),
              <EmailForm user={user} onClose={close} />,
            )}
            value={user.email}
            editRef={editEmail}
          >
            {user.pendingEmail && (
              <PendingEmail
                email={user.pendingEmail}
                onCanceled={() => editEmail.current?.focus()}
              />
            )}
          </AccountRow>
          <AccountRow
            {...row(
              'password',
              t('editPassword'),
              <PasswordForm email={user.email} onClose={close} />,
            )}
            value={<span aria-hidden>••••••••</span>}
          />
        </div>
      </main>
    </div>
  );
}
