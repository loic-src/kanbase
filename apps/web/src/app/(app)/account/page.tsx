import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AccountPage } from '../../../features/account/account-page';

/** "My account · Kanbase" (the layout's title template). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Account');
  return { title: t('title') };
}

/** "My account": protected by src/proxy.ts. */
export default function Page() {
  return <AccountPage />;
}
