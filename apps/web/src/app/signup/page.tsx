import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { SignUpScreen } from '../../features/auth/auth-screens';
import { safeNext } from '../../features/auth/redirect';
import { SESSION_COOKIE } from '../../features/auth/session-cookie';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.signup');
  return { title: `${t('title')} · Kanbase` };
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  const hasSession = (await cookies()).has(SESSION_COOKIE);
  return (
    <SignUpScreen
      next={safeNext(typeof next === 'string' ? next : null)}
      hasSession={hasSession}
    />
  );
}
