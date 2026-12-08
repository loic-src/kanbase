import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoginScreen } from '../../features/auth/auth-screens';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.login');
  return { title: `${t('title')} · Kanbase` };
}

export default function LoginPage() {
  return <LoginScreen next="/boards" />;
}
