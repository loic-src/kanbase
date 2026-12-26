'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useKeptInvitation } from '../sharing/invitation-store';
import { AuthCard, authLink, AuthPending } from './auth-card';
import { LoginForm } from './login-form';
import { HOME, INVITATION, withNext } from './redirect';
import { useMe } from './session';
import { SignUpForm } from './signup-form';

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

/** The address invited, when signing in or up leads to an invitation. */
function useInvitedEmail(next: string): string | undefined {
  const kept = useKeptInvitation();
  return next === INVITATION ? kept?.email : undefined;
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
  const email = useInvitedEmail(next);
  // To an invitation only: a new account can open nothing else yet.
  const signUpHref = withNext('/signup', next === INVITATION ? next : HOME);
  if (!showForm) return <AuthPending />;
  return (
    <AuthCard
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={
        <>
          {t('login.noAccount')}{' '}
          <Link href={signUpHref} className={authLink}>
            {t('login.signUpLink')}
          </Link>
        </>
      }
    >
      {/* A new form once the address is read, after the server's page. */}
      <LoginForm key={email} onSuccess={leave} initialEmail={email} />
    </AuthCard>
  );
}

export function SignUpScreen({ next, hasSession }: ScreenProps) {
  const t = useTranslations('Auth');
  const { showForm, leave } = useLeaveWhenSignedIn(next, hasSession);
  const email = useInvitedEmail(next);
  const loginHref = withNext('/login', next);
  if (!showForm) return <AuthPending />;
  return (
    <AuthCard
      wide
      title={t('signup.title')}
      subtitle={t('signup.subtitle')}
      footer={
        <>
          {t('signup.haveAccount')}{' '}
          <Link href={loginHref} className={authLink}>
            {t('signup.loginLink')}
          </Link>
        </>
      }
    >
      <SignUpForm
        key={email}
        onSuccess={leave}
        initialEmail={email}
        loginHref={loginHref}
      />
    </AuthCard>
  );
}
