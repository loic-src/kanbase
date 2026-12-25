import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '../../features/auth/session-cookie';
import { InvitationScreen } from '../../features/sharing/invitation-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Invitation');
  return { title: t('title') };
}

export default async function InvitationPage() {
  const hasSession = (await cookies()).has(SESSION_COOKIE);
  return <InvitationScreen hasSession={hasSession} />;
}
