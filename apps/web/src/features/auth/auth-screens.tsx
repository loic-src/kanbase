'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AuthCard } from './auth-card';
import { LoginForm } from './login-form';
import { useMe } from './session';
import { SignUpForm } from './signup-form';

const footerLink = 'font-semibold text-brand-text';

/**
 * Already signed in: go on to `next`. Checked here rather than in the
 * proxy, which only sees the cookie: a stale one must still reach the form.
 */
function useLeaveWhenSignedIn(next: string) {
  const router = useRouter();
  const { data: user } = useMe();
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);
  return () => router.replace(next);
}

/** The sign-in page; `next` is where to go once signed in (already checked). */
export function LoginScreen({ next }: { next: string }) {
  const t = useTranslations('Auth');
  const leave = useLeaveWhenSignedIn(next);
  return (
    <AuthCard
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={
        <>
          {t('login.noAccount')}{' '}
          <Link href="/signup" className={footerLink}>
            {t('login.signUpLink')}
          </Link>
        </>
      }
    >
      <LoginForm onSuccess={leave} />
    </AuthCard>
  );
}

export function SignUpScreen({ next }: { next: string }) {
  const t = useTranslations('Auth');
  const leave = useLeaveWhenSignedIn(next);
  return (
    <AuthCard
      wide
      title={t('signup.title')}
      subtitle={t('signup.subtitle')}
      footer={
        <>
          {t('signup.haveAccount')}{' '}
          <Link href="/login" className={footerLink}>
            {t('signup.loginLink')}
          </Link>
        </>
      }
    >
      <SignUpForm onSuccess={leave} />
    </AuthCard>
  );
}
