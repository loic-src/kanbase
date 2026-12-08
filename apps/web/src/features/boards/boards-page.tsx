'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type Ref } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import { ApiError } from '../../lib/api';
import { AppHeader } from '../account/app-header';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { BoardTile } from './board-tile';
import { CreateBoardDialog } from './create-board-dialog';
import { useBoards } from './queries';

/** « Mes tableaux »: the user's boards, newest first, or the first-run invitation. */
export function BoardsPage() {
  const t = useTranslations('Boards');
  const { data: user, error: meError } = useMe();
  const boards = useBoards();
  const [creating, setCreating] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const headerButton = useRef<HTMLButtonElement>(null);

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = meError instanceof ApiError && meError.status === 401;
    return (
      <main aria-busy={!meError} className="min-h-screen bg-dots p-6">
        {meError && !lost && <RequestAlert error={meError} />}
      </main>
    );
  }

  const newBoard = (ref?: Ref<HTMLButtonElement>) => (
    <Button
      ref={ref}
      variant="primary"
      onClick={(event) => {
        opener.current = event.currentTarget;
        setCreating(true);
      }}
    >
      <Plus aria-hidden strokeWidth={1.75} />
      {t('newBoard')}
    </Button>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader user={user} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-paper px-6 py-5">
        <div className="flex flex-auto items-center gap-2.5">
          <h1 className="m-0 text-2xl/[30px] font-extrabold tracking-tight whitespace-nowrap">
            {t('title')}
          </h1>
          {/* 1 px lower: the letters sit below the middle of their line box. */}
          {boards.data && (
            <Count className="translate-y-px">{boards.data.length}</Count>
          )}
        </div>
        {newBoard(headerButton)}
      </div>
      <main
        aria-busy={boards.isPending}
        className="flex-1 bg-dots px-6 pt-6 pb-10"
      >
        {boards.error && <RequestAlert error={boards.error} />}
        {boards.data?.length === 0 && (
          <div className="mx-auto flex max-w-100 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
            <BrandMark className="size-14" />
            <h2 className="m-0 mt-1 text-xl/[26px] font-bold">
              {t('emptyTitle')}
            </h2>
            <p className="m-0 mb-2 text-sm/[22px] text-ink-muted">
              {t('emptyText')}
            </p>
            {newBoard()}
          </div>
        )}
        {boards.data && boards.data.length > 0 && (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(256px,1fr))] gap-4 p-0">
            {boards.data.map((board) => (
              <BoardTile key={board.id} board={board} />
            ))}
          </ul>
        )}
      </main>
      <CreateBoardDialog
        open={creating}
        onOpenChange={setCreating}
        // The empty state's button is gone once the first board exists.
        returnFocus={() =>
          opener.current?.isConnected ? opener.current : headerButton.current
        }
      />
    </div>
  );
}
