'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from './auth-card';
import { LoginForm } from './login-form';
import { SignUpForm } from './signup-form';

const footerLink = 'font-semibold text-brand-text';

/** The sign-in page; `next` is where to go once signed in (already checked). */
export function LoginScreen({ next }: { next: string }) {
  const t = useTranslations('Auth');
  const router = useRouter();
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
      <LoginForm onSuccess={() => router.replace(next)} />
    </AuthCard>
  );
}

export function SignUpScreen({ next }: { next: string }) {
  const t = useTranslations('Auth');
  const router = useRouter();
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
      <SignUpForm onSuccess={() => router.replace(next)} />
    </AuthCard>
  );
}
