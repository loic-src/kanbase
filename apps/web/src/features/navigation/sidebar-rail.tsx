'use client';

import type { User } from '@kanbase/shared';
import { CalendarCheck, LayoutGrid, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { TooltipProvider, WithTooltip } from '../../components/ui/tooltip';
import { colorHue } from '../../lib/colors';
import { AccountMenu } from '../account/account-menu';
import { sortBoards } from '../boards/board-list';
import { CreateBoardDialog } from '../boards/create-board-dialog';
import { useBoards } from '../boards/queries';
import { useBoardSort } from '../boards/use-board-sort';
import { boardInitials } from './board-initials';

/** kb-sidebar__rail-item: a 40 px square icon, the page shown on column. */
const itemClass =
  'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-ink-muted no-underline hover:text-ink not-aria-[current=page]:hover:bg-column-soft aria-[current=page]:bg-column aria-[current=page]:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand';

/**
 * The collapsed sidebar on a computer (design system Sidebar, the rail):
 * the logo, `expandButton`, "My boards", "Due soon", "+", one badge per board
 * (its color and two initials) in the order of "My boards", the
 * account at the foot. Each entry is named in a tooltip, a badge by the
 * board's full title.
 */
export function SidebarRail({
  user,
  expandButton,
}: {
  user: User;
  expandButton: ReactElement;
}) {
  const t = useTranslations('Sidebar');
  const tb = useTranslations('Boards');
  const td = useTranslations('Due');
  const locale = useLocale();
  const pathname = usePathname();
  const boards = useBoards();
  const [sort] = useBoardSort();
  const [creating, setCreating] = useState(false);
  const newButton = useRef<HTMLButtonElement>(null);

  const shown = sortBoards(boards.data ?? [], sort, locale);
  const page = (href: string) =>
    pathname === href ? ('page' as const) : undefined;

  return (
    <TooltipProvider>
      <div className="flex shrink-0 flex-col items-center gap-1 pt-3 pb-1">
        <WithTooltip label="Kanbase">
          <Link
            href="/boards"
            aria-label="Kanbase"
            className={`${itemClass} hover:bg-transparent`}
          >
            <BrandMark className="size-8" />
          </Link>
        </WithTooltip>
        <WithTooltip label={t('expand')}>{expandButton}</WithTooltip>
        <WithTooltip label={tb('title')}>
          <Link
            href="/boards"
            aria-label={tb('title')}
            aria-current={page('/boards')}
            className={itemClass}
          >
            <LayoutGrid aria-hidden strokeWidth={1.75} className="size-4" />
          </Link>
        </WithTooltip>
        <WithTooltip label={td('title')}>
          <Link
            href="/due"
            aria-label={td('title')}
            aria-current={page('/due')}
            className={itemClass}
          >
            <CalendarCheck aria-hidden strokeWidth={1.75} className="size-4" />
          </Link>
        </WithTooltip>
        <div aria-hidden className="my-1.5 h-px w-8 bg-line" />
        <WithTooltip label={t('newBoard')}>
          <button
            ref={newButton}
            type="button"
            aria-label={t('newBoard')}
            onClick={() => setCreating(true)}
            className={itemClass}
          >
            <Plus aria-hidden strokeWidth={1.75} className="size-4" />
          </button>
        </WithTooltip>
      </div>
      <ul
        aria-label={t('boards')}
        className="m-0 flex min-h-0 w-full flex-1 list-none flex-col items-center gap-2 overflow-y-auto px-0 pt-1.5 pb-3"
      >
        {shown.map((board) => {
          const color = `var(--board-${colorHue(board.color)})`;
          return (
            <li key={board.id}>
              <WithTooltip label={board.title}>
                <Link
                  href={`/boards/${board.id}`}
                  aria-label={board.title}
                  aria-current={page(`/boards/${board.id}`)}
                  style={{ '--badge': color } as CSSProperties}
                  className="flex size-9 items-center justify-center rounded-md bg-(--badge) text-[13px]/none font-bold tracking-[0.02em] text-primary-foreground no-underline shadow-badge transition-transform duration-120 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand aria-[current=page]:shadow-badge-current"
                >
                  {boardInitials(board.title)}
                </Link>
              </WithTooltip>
            </li>
          );
        })}
      </ul>
      <div className="flex w-full shrink-0 justify-center border-t border-line py-3">
        <AccountMenu user={user} compact />
      </div>
      <CreateBoardDialog
        open={creating}
        onOpenChange={setCreating}
        returnFocus={() => newButton.current}
      />
    </TooltipProvider>
  );
}
