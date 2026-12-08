import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignUpScreen } from '../../features/auth/auth-screens';
import { safeNext } from '../../features/auth/redirect';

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
  return (
    <SignUpScreen next={safeNext(typeof next === 'string' ? next : null)} />
  );
}
