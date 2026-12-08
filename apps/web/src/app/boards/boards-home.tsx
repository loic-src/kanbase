'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '../../components/ui/button';
import { useLogout, useMe } from '../../features/auth/session';

/** Temporary: replaced by « Mes tableaux » (the user, and a way out). */
export function BoardsHome() {
  const t = useTranslations('Boards');
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-dots">
      {user && (
        <h1 className="text-2xl font-bold">
          {user.firstName
            ? t('greeting', { firstName: user.firstName })
            : t('greetingNoName')}
        </h1>
      )}
      <Button busy={logout.isPending} onClick={() => logout.mutate()}>
        <LogOut aria-hidden strokeWidth={1.75} />
        {t('signOut')}
      </Button>
    </main>
  );
}
