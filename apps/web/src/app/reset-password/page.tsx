import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ResetPasswordScreen } from '../../features/auth/password-reset-screens';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.reset');
  return { title: t('title') };
}

export default function ResetPasswordPage() {
  return <ResetPasswordScreen />;
}
