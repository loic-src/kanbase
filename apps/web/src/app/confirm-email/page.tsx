import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ConfirmEmailScreen } from '../../features/auth/confirm-email-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.confirm');
  return { title: t('title') };
}

export default function ConfirmEmailPage() {
  return <ConfirmEmailScreen />;
}
