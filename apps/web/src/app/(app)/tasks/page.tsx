import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TasksPage } from '../../../features/tasks/tasks-page';

/** "My tasks · Kanbase" (the layout's title template). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Tasks');
  return { title: t('title') };
}

/** "My tasks": protected by src/proxy.ts. */
export default function Page() {
  return <TasksPage />;
}
