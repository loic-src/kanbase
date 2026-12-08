'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AuthCard, AuthPending } from './auth-card';
import { LoginForm } from './login-form';
import { useMe } from './session';
import { SignUpForm } from './signup-form';

const footerLink = 'font-semibold text-brand-text';

/**
 * Already signed in: go on to `next`, without showing the form. Checked
 * here rather than in the proxy, which only sees the cookie: a stale one
 * must still reach the form. Without a cookie, nothing to check: the form
 * shows at once. Returns whether to show the form, and how to leave.
 */
function useLeaveWhenSignedIn(next: string, hasSession: boolean) {
  const router = useRouter();
  const { data: user, isError } = useMe({ enabled: hasSession });
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);
  const showForm = !user && (!hasSession || isError);
  return { showForm, leave: () => router.replace(next) };
}

interface ScreenProps {
  /** Where to go once signed in (already checked by safeNext). */
  next: string;
  /** Whether the request carried a session cookie (maybe stale). */
  hasSession: boolean;
}

export function LoginScreen({ next, hasSession }: ScreenProps) {
  const t = useTranslations('Auth');
  const { showForm, leave } = useLeaveWhenSignedIn(next, hasSession);
  if (!showForm) return <AuthPending />;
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

export function SignUpScreen({ next, hasSession }: ScreenProps) {
  const t = useTranslations('Auth');
  const { showForm, leave } = useLeaveWhenSignedIn(next, hasSession);
  if (!showForm) return <AuthPending />;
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
