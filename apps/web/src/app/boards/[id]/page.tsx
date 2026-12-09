import { BoardPage } from '../../../features/board/board-page';

/** A board's page: protected by src/proxy.ts. */
export default async function Page({ params }: PageProps<'/boards/[id]'>) {
  const { id } = await params;
  return <BoardPage id={id} />;
}
