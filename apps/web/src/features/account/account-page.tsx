'use client';

import { useTranslations } from 'next-intl';
import { ApiError } from '../../lib/api';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { AccountSection } from './account-section';
import { EmailForm } from './email-form';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';

/** "My account": the name, the email and the password, each saved apart. */
export function AccountPage() {
  const t = useTranslations('Account');
  const { data: user, error } = useMe();

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = error instanceof ApiError && error.status === 401;
    return (
      <main aria-busy={!error} className="min-h-screen bg-dots p-6">
        {error && !lost && <RequestAlert error={error} />}
      </main>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-line bg-paper px-6 py-5">
        <h1 className="m-0 text-2xl/9 font-extrabold tracking-tight">
          {t('title')}
        </h1>
      </div>
      <main className="flex-1 bg-dots px-6 pt-6 pb-10 max-[480px]:px-4">
        <div className="flex max-w-140 flex-col gap-4">
          <AccountSection title={t('profile')}>
            <ProfileForm user={user} />
          </AccountSection>
          <AccountSection title={t('email')}>
            <EmailForm user={user} />
          </AccountSection>
          <AccountSection title={t('password')}>
            <PasswordForm email={user.email} />
          </AccountSection>
        </div>
      </main>
    </div>
  );
}
