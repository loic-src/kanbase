'use client';

import type { Board } from '@kanbase/shared';
import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { boardHue } from './board-hue';
import { BoardIcon } from './board-icon';

/**
 * A board on « Mes tableaux » (design system BoardTile): tinted cover, the
 * icon on the board's colour, title (the whole tile opens the board), date
 * and description.
 */
export function BoardTile({ board }: { board: Board }) {
  const t = useTranslations('Boards');
  const format = useFormatter();
  const colour = {
    '--board-color': `var(--board-${boardHue(board.id)})`,
  } as CSSProperties;

  return (
    <li
      style={colour}
      className="board-tile-relief relative flex min-h-28 flex-col overflow-hidden rounded-lg border border-edge bg-card px-4 pb-4 transition-[translate,box-shadow,border-color] duration-180 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-1 has-[a:focus-visible]:outline-brand hover:-translate-y-0.5 hover:border-edge-strong motion-reduce:transition-none"
    >
      <div aria-hidden className="board-cover -mx-4 h-11 shrink-0" />
      <div className="flex flex-col gap-1">
        <span
          aria-hidden
          className="board-mark -mt-8 mb-1 inline-flex size-10 items-center justify-center rounded-lg border-3 border-card text-primary-foreground"
        >
          <BoardIcon icon={board.icon} className="size-5" />
        </span>
        <Link
          href={`/boards/${board.id}`}
          className="text-base/[22px] font-bold tracking-[-0.01em] text-ink no-underline outline-0 wrap-anywhere after:absolute after:inset-0 after:rounded-[inherit]"
        >
          {board.title}
        </Link>
        <span className="text-xs text-ink-muted">
          {t('createdOn', {
            date: format.dateTime(new Date(board.createdAt), {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }),
          })}
        </span>
        {board.description && (
          <p className="m-0 mt-1 line-clamp-2 text-[13px]/[18px] text-ink-muted wrap-anywhere">
            {board.description}
          </p>
        )}
      </div>
    </li>
  );
}
