import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DuePage } from '../../../features/due/due-page';

/** "Due soon · Kanbase" (the layout's title template). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Due');
  return { title: t('title') };
}

/** "Due soon": protected by src/proxy.ts. */
export default function Page() {
  return <DuePage />;
}
