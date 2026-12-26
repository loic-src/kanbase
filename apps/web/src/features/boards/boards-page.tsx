'use client';

import type { Board } from '@kanbase/shared';
import { Plus, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type Ref } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import { SearchField } from '../../components/ui/search-field';
import { ApiError } from '../../lib/api';
import { useGridGlide } from '../../lib/grid-glide';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { filterBoards, sortBoards } from './board-list';
import { ReceivedInvitations } from '../sharing/received-invitations';
import { LeaveBoardDialog } from '../sharing/leave-board-dialog';
import { BoardSortMenu } from './board-sort-menu';
import { BoardTile } from './board-tile';
import { CreateBoardDialog } from './create-board-dialog';
import { DeleteBoardDialog } from './delete-board-dialog';
import { EditBoardDialog } from './edit-board-dialog';
import { useBoards } from './queries';
import { useBoardSort } from './use-board-sort';

/**
 * "My boards": the user's boards, searched and sorted (newest first by
 * default), each with its "…" menu; or the first-run invitation.
 */
export function BoardsPage() {
  // The sidebar sliding changes the columns: the tiles glide to their place.
  const glide = useGridGlide();
  const t = useTranslations('Boards');
  const locale = useLocale();
  const { data: user, error: meError } = useMe();
  const boards = useBoards({ watched: true });
  const [sort, setSort] = useBoardSort();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  // The board of the edit, delete or leave dialog, kept while the dialog fades out.
  const [target, setTarget] = useState<Board | null>(null);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const headerButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = meError instanceof ApiError && meError.status === 401;
    return (
      <main aria-busy={!meError} className="min-h-screen bg-dots p-6">
        {meError && !lost && <RequestAlert error={meError} />}
      </main>
    );
  }

  // Once a dialog closes, the focus goes back to the button that opened
  // it, or to "New board" when it is gone (empty state, deleted tile).
  const returnFocus = () =>
    opener.current?.isConnected ? opener.current : headerButton.current;

  const all = boards.data ?? [];
  const searching = query.trim() !== '';
  const shown = sortBoards(filterBoards(all, query), sort, locale);
  const clearSearch = () => {
    setQuery('');
    searchInput.current?.focus();
  };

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
    // The header follows the window (xl: 1280 px, a 1024 px page beside the
    // open sidebar), not the page: collapsing the sidebar leaves it as it is.
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b border-line bg-paper px-6 py-5">
        <div className="flex flex-auto items-center gap-2.5">
          <h1 className="m-0 text-2xl/[30px] font-extrabold tracking-tight whitespace-nowrap">
            {t('title')}
          </h1>
          {/* 1 px lower: the letters sit below the middle of their line box. */}
          {boards.data && (
            <Count className="translate-y-px">
              {searching
                ? t('matchCount', { shown: shown.length, total: all.length })
                : all.length}
            </Count>
          )}
        </div>
        {all.length > 0 && (
          // All on one line from a 1280 px window; narrower, under the title
          // and the button, the whole width (never the button alone on a line).
          <search className="order-last flex w-full gap-3 xl:order-none xl:w-auto">
            <SearchField
              ref={searchInput}
              label={t('search')}
              clearLabel={t('clearSearch')}
              value={query}
              onValueChange={setQuery}
              className="min-w-0 flex-1 xl:w-70 xl:flex-none"
            />
            <BoardSortMenu sort={sort} onSortChange={setSort} />
          </search>
        )}
        {newBoard(headerButton)}
      </div>
      <main
        aria-busy={boards.isPending}
        className="flex-1 bg-dots px-6 pt-6 pb-10"
      >
        <ReceivedInvitations
          user={user}
          onGone={() => headerButton.current?.focus()}
        />
        {/* Once the boards show, a check that fails says nothing. */}
        {boards.error && !boards.data && <RequestAlert error={boards.error} />}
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
        {all.length > 0 && shown.length === 0 && (
          <div className="mx-auto flex max-w-105 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-column text-ink-muted">
              <Search aria-hidden strokeWidth={1.75} className="size-7" />
            </span>
            <h2 className="m-0 mt-1 text-xl/[26px] font-bold wrap-anywhere">
              {t('noMatchTitle', { query: query.trim() })}
            </h2>
            <p className="m-0 mb-2 text-sm/[22px] text-ink-muted">
              {t('noMatchText')}
            </p>
            <Button onClick={clearSearch}>{t('clearSearch')}</Button>
          </div>
        )}
        {shown.length > 0 && (
          <ul
            ref={glide}
            className="relative m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(256px,1fr))] gap-4 p-0"
          >
            {shown.map((board) => (
              <BoardTile
                key={board.id}
                board={board}
                query={query}
                onEdit={(chosen, button) => {
                  opener.current = button;
                  setTarget(chosen);
                  setEditing(true);
                }}
                onRemove={(chosen, button) => {
                  opener.current = button;
                  setTarget(chosen);
                  setRemoving(true);
                }}
              />
            ))}
          </ul>
        )}
      </main>
      <CreateBoardDialog
        open={creating}
        onOpenChange={setCreating}
        returnFocus={returnFocus}
      />
      {target && (
        <>
          <EditBoardDialog
            board={target}
            open={editing}
            onOpenChange={setEditing}
            returnFocus={returnFocus}
          />
          {target.role === 'EDITOR' ? (
            <LeaveBoardDialog
              board={target}
              userId={user.id}
              open={removing}
              onOpenChange={setRemoving}
              returnFocus={returnFocus}
            />
          ) : (
            <DeleteBoardDialog
              board={target}
              open={removing}
              onOpenChange={setRemoving}
              returnFocus={returnFocus}
            />
          )}
        </>
      )}
    </div>
  );
}
