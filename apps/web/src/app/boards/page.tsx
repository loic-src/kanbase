import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { BoardsPage } from '../../features/boards/boards-page';

/** « Mes tableaux · Kanbase » (the layout's title template). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Boards');
  return { title: t('title') };
}

/** « Mes tableaux »: protected by src/proxy.ts. */
export default function Page() {
  return <BoardsPage />;
}
