import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '../../../../features/auth/session-cookie';
import { BoardPage } from '../../../../features/board/board-page';
import { boardTitle } from '../../../../features/board/board-title';
import { apiUrl } from '../../../../lib/env';

/** The tab shows the board's name ("Studio website · Kanbase"). */
export async function generateMetadata({
  params,
}: PageProps<'/boards/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const title = await boardTitle(id, apiUrl(), token);
  return title === null ? {} : { title };
}

/** A board's page: protected by src/proxy.ts. */
export default async function Page({ params }: PageProps<'/boards/[id]'>) {
  const { id } = await params;
  return <BoardPage id={id} />;
}
