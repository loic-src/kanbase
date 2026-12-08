'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '../../components/ui/button';
import { RequestAlert } from '../../features/auth/form-errors';
import { useLogout, useMe } from '../../features/auth/session';
import { ApiError } from '../../lib/api';

/** Temporary: replaced by « Mes tableaux » (the user, and a way out). */
export function BoardsHome() {
  const t = useTranslations('Boards');
  const { data: user, error } = useMe();
  const logout = useLogout();
  const shell =
    'flex min-h-screen flex-col items-center justify-center gap-6 bg-dots';

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = error instanceof ApiError && error.status === 401;
    return (
      <main aria-busy={!error} className={shell}>
        {error && !lost && <RequestAlert error={error} />}
      </main>
    );
  }

  return (
    <main className={shell}>
      <h1 className="text-2xl font-bold">
        {user.firstName
          ? t('greeting', { firstName: user.firstName })
          : t('greetingNoName')}
      </h1>
      <Button busy={logout.isPending} onClick={() => logout.mutate()}>
        <LogOut aria-hidden strokeWidth={1.75} />
        {t('signOut')}
      </Button>
    </main>
  );
}
