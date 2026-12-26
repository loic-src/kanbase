'use client';

import type { Board } from '@kanbase/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { Users } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Highlighted } from '../../components/ui/highlighted';
import { colorHue } from '../../lib/colors';
import { excerpt } from '../../lib/fold';
import { BoardActionsMenu } from './board-actions-menu';

/**
 * A board on "My boards" (design system BoardTile): its title in the
 * tinted band of the board's color (the whole tile opens the board), the
 * date and description below, and the "…" menu in the band's corner. The search's text is
 * marked in the title and the description, which then starts a little
 * before it when it comes too far for the two lines shown.
 */
export function BoardTile({
  board,
  query = '',
  onEdit,
  onRemove,
}: {
  board: Board;
  query?: string;
  onEdit: (board: Board, opener: HTMLButtonElement) => void;
  /** Delete, or leave someone else's. */
  onRemove: (board: Board, opener: HTMLButtonElement) => void;
}) {
  const t = useTranslations('Boards');
  const format = useFormatter();
  const color = {
    '--board-color': `var(--board-${colorHue(board.color)})`,
  } as CSSProperties;

  return (
    <li
      style={color}
      className="board-tile-relief relative flex min-h-28 flex-col overflow-hidden rounded-lg border border-edge bg-card px-4 pb-4 transition-[translate,box-shadow,border-color] duration-180 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-1 has-[a:focus-visible]:outline-brand hover:-translate-y-0.5 hover:border-edge-strong motion-reduce:transition-none"
    >
      {/* The title in the band ("option C"): it grows with a second line;
          room on its right for the "…" menu. */}
      <div
        data-slot="board-cover"
        className="board-cover -mx-4 flex min-h-11 shrink-0 items-center py-2.5 pr-10 pl-4"
      >
        <Link
          href={`/boards/${board.id}`}
          className="text-base/[22px] font-bold tracking-[-0.01em] text-ink no-underline outline-0 wrap-anywhere after:absolute after:inset-0 after:rounded-[inherit]"
        >
          <Highlighted text={board.title} query={query} />
        </Link>
      </div>
      <div className="mt-2.5 flex flex-col gap-1">
        <div className="flex flex-wrap gap-x-2 text-xs text-ink-muted">
          <span>
            {t('createdOn', {
              date: format.dateTime(new Date(board.createdAt), {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })}
          </span>
          {board.shared && (
            <span className="flex items-center gap-1 font-semibold">
              <Users aria-hidden strokeWidth={1.75} className="size-3.5" />
              {t(board.role === 'EDITOR' ? 'sharedWithYou' : 'shared')}
            </span>
          )}
        </div>
        {board.description && (
          <p className="m-0 mt-1 line-clamp-2 text-[13px]/[18px] text-ink-muted wrap-anywhere">
            <Highlighted
              text={excerpt(board.description, query)}
              query={query}
            />
          </p>
        )}
      </div>
      {/* Above the link that covers the tile: a click here opens the menu. */}
      <BoardActionsMenu
        title={board.title}
        role={board.role}
        onEdit={(opener) => onEdit(board, opener)}
        onRemove={(opener) => onRemove(board, opener)}
        className="absolute top-1.5 right-1.5 z-1 text-ink not-disabled:hover:bg-card/70"
      />
    </li>
  );
}
