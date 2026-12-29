'use client';

import type { User } from '@kanbase/shared';
import { CalendarCheck, LayoutGrid, Plus, Search, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import { Highlighted } from '../../components/ui/highlighted';
import { SearchField } from '../../components/ui/search-field';
import { colorHue } from '../../lib/colors';
import { matches } from '../../lib/fold';
import { AccountMenu } from '../account/account-menu';
import { isShared, sortBoards } from '../boards/board-list';
import { CreateBoardDialog } from '../boards/create-board-dialog';
import { useBoards } from '../boards/queries';
import { useBoardSort } from '../boards/use-board-sort';
import { useDueGroups } from '../due/queries';

/**
 * A row of the sidebar, the same for "My boards" and for a board: hover
 * lighter than the page shown (bold, column). What ends it (count, icon)
 * stops at the same right edge as the icons of the buttons above and below.
 */
const rowClass =
  'group flex min-h-9 items-center gap-2.5 rounded-md pr-1.5 pl-2.5 text-sm/5 font-medium text-ink-muted no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand not-aria-[current=page]:hover:bg-column-soft hover:text-ink aria-[current=page]:bg-column aria-[current=page]:font-bold aria-[current=page]:text-ink';

/**
 * What the sidebar holds (design system Sidebar), on a computer as on a
 * phone's menu: the brand and `closeButton`, "My boards", "Due soon" with
 * the number of cards overdue or due today, the boards
 * in the order of "My boards", each with a dot in its color, ringed for the
 * open one (searched by title, the text searched marked, one created with "+"), the account menu
 * at the foot. `onNavigate`: a link was followed.
 */
export function SidebarPanel({
  user,
  closeButton,
  onNavigate,
}: {
  user: User;
  closeButton: ReactNode;
  onNavigate?: () => void;
}) {
  const t = useTranslations('Sidebar');
  const tb = useTranslations('Boards');
  const td = useTranslations('Due');
  const locale = useLocale();
  const pathname = usePathname();
  const boards = useBoards();
  const { groups: due } = useDueGroups();
  const pressing = due ? due.overdue.length + due.today.length : 0;
  const [sort] = useBoardSort();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const headingId = useId();

  // The field takes the focus as it opens, the magnifier once it closes.
  const toggledSearch = useRef(false);
  useEffect(() => {
    if (!toggledSearch.current) return;
    toggledSearch.current = false;
    (searching ? searchInput : searchButton).current?.focus();
  }, [searching]);
  const openSearch = () => {
    toggledSearch.current = true;
    setSearching(true);
  };
  const closeSearch = () => {
    toggledSearch.current = true;
    setQuery('');
    setSearching(false);
  };

  const all = boards.data ?? [];
  const shown = sortBoards(
    all.filter((board) => matches(query, board.title)),
    sort,
    locale,
  );
  const page = (href: string) =>
    pathname === href ? ('page' as const) : undefined;

  return (
    <>
      <div className="flex min-h-16 shrink-0 items-center gap-2 pr-3 pl-4">
        <Link
          href="/boards"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-2 text-xl/6 font-extrabold tracking-[-0.03em] text-ink no-underline"
        >
          <BrandMark className="size-8" />
          Kanbase
        </Link>
        {closeButton}
      </div>
      <div className="flex flex-col gap-0.5 px-3 pt-1 pb-2">
        <Link
          href="/boards"
          aria-current={page('/boards')}
          onClick={onNavigate}
          className={rowClass}
        >
          <LayoutGrid aria-hidden strokeWidth={1.75} className="size-4" />
          <span className="min-w-0 flex-1 truncate">{tb('title')}</span>
          {boards.data && <Count>{all.length}</Count>}
        </Link>
        <Link
          href="/due"
          aria-current={page('/due')}
          onClick={onNavigate}
          className={rowClass}
        >
          <CalendarCheck aria-hidden strokeWidth={1.75} className="size-4" />
          <span className="min-w-0 flex-1 truncate">{td('title')}</span>
          {pressing > 0 && <Count>{pressing}</Count>}
        </Link>
      </div>
      {searching ? (
        // Escape here clears the search, not the phone's menu.
        <div data-own-escape className="pt-2 pr-3 pb-1.5 pl-4.5">
          <span id={headingId} className="sr-only">
            {t('boards')}
          </span>
          <SearchField
            ref={searchInput}
            label={t('search')}
            clearLabel={t('clearSearch')}
            value={query}
            onValueChange={setQuery}
            onClear={closeSearch}
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeSearch();
            }}
            className="h-8"
          />
        </div>
      ) : (
        <div className="flex items-center gap-2 pt-3 pr-3 pb-1 pl-5.5">
          <span
            id={headingId}
            className="flex-1 text-[13px]/[18px] font-semibold text-ink-muted"
          >
            {t('boards')}
          </span>
          <Button
            ref={searchButton}
            variant="ghost"
            size="sm"
            icon
            aria-label={t('search')}
            onClick={openSearch}
          >
            <Search aria-hidden strokeWidth={1.75} />
          </Button>
          <Button
            ref={newButton}
            variant="ghost"
            size="sm"
            icon
            aria-label={t('newBoard')}
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden strokeWidth={1.75} />
          </Button>
        </div>
      )}
      {searching && boards.data && shown.length === 0 ? (
        <p className="m-0 flex-1 py-1.5 pr-3 pl-5.5 text-[13px]/[18px] text-ink-muted">
          {t('noMatch')}
        </p>
      ) : (
        <ul
          aria-labelledby={headingId}
          className="relative m-0 flex min-h-0 flex-1 list-none flex-col gap-0.5 overflow-y-auto px-3 pt-1 pb-3"
        >
          {shown.map((board) => (
            <li key={board.id}>
              <Link
                href={`/boards/${board.id}`}
                aria-current={page(`/boards/${board.id}`)}
                onClick={onNavigate}
                className={rowClass}
              >
                {/* As wide as the icon of "My boards": the names line up. */}
                <span aria-hidden className="flex w-4 shrink-0 justify-center">
                  <span
                    className="size-2.5 rounded-full outline-offset-2 outline-ink group-aria-[current=page]:outline-2"
                    style={{
                      backgroundColor: `var(--board-${colorHue(board.color)})`,
                    }}
                  />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <Highlighted text={board.title} query={query} />
                </span>
                {isShared(board) && (
                  <>
                    <Users
                      aria-hidden
                      strokeWidth={1.75}
                      className="size-4 shrink-0"
                    />
                    <span className="sr-only">{tb('shared')}</span>
                  </>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="shrink-0 border-t border-line p-3">
        <AccountMenu user={user} onNavigate={onNavigate} />
      </div>
      <CreateBoardDialog
        open={creating}
        onOpenChange={setCreating}
        returnFocus={() => newButton.current}
      />
    </>
  );
}
