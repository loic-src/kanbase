import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { NotFoundPage } from '../features/errors/not-found-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ErrorPages');
  return { title: t('notFoundTitle') };
}

/** Any address that leads nowhere. */
export default function NotFound() {
  return <NotFoundPage />;
}
