import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignUpScreen } from '../../features/auth/auth-screens';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.signup');
  return { title: `${t('title')} · Kanbase` };
}

export default function SignUpPage() {
  return <SignUpScreen next="/boards" />;
}
