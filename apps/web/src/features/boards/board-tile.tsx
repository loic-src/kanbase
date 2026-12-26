'use client';

import type { Board, BoardRole } from '@kanbase/shared';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AvatarStack } from '../../components/ui/avatar';
import { Highlighted } from '../../components/ui/highlighted';
import { colorHue } from '../../lib/colors';
import { excerpt } from '../../lib/fold';
import { displayName, initials } from '../account/initials';
import { BoardActionsMenu } from './board-actions-menu';
import { isShared } from './board-list';

/**
 * A board on "My boards" (design system BoardTile): its title in the tinted
 * band of the board's color (the whole tile opens the board), its description
 * below, then its date or who shares it, with its members, at the foot; and
 * the "…" menu in the band's corner. The search's text is marked in the title
 * and the description, which then starts a little before it when it comes too
 * far for the two lines shown.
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
  const locale = useLocale();
  const members = board.members ?? [];
  const names = (of: BoardRole) =>
    new Intl.ListFormat(locale).format(
      members.filter((member) => member.role === of).map(displayName),
    );
  const color = {
    '--board-color': `var(--board-${colorHue(board.color)})`,
  } as CSSProperties;

  return (
    <li
      style={color}
      className="board-tile-relief relative flex flex-col overflow-hidden rounded-lg border border-edge bg-card px-4 pb-2 transition-[translate,box-shadow,border-color] duration-180 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-1 has-[a:focus-visible]:outline-brand hover:-translate-y-0.5 hover:border-edge-strong motion-reduce:transition-none"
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
      {/* Room for two lines, so that every tile has the same shape. */}
      <div className="mt-3 mb-3 min-h-9 text-[13px]/[18px]">
        {board.description ? (
          <p className="m-0 line-clamp-2 text-ink wrap-anywhere">
            <Highlighted
              text={excerpt(board.description, query)}
              query={query}
            />
          </p>
        ) : (
          // In italics: the app says it, nobody wrote it.
          <p className="m-0 text-xs/[18px] text-ink-muted italic">
            {t('noDescription')}
          </p>
        )}
      </div>
      {/* What the app says of the board, on one line, apart from what its
          owner wrote. */}
      <div className="-mx-4 mt-auto flex items-center justify-between gap-2 border-t border-line px-4 pt-2 text-xs/6 text-ink-muted">
        {board.role === 'EDITOR' && isShared(board) ? (
          <span className="min-w-0 truncate">
            {t('sharedBy', { name: names('OWNER') })}
          </span>
        ) : (
          <span className="min-w-0 truncate">
            {t('createdOn', {
              date: format.dateTime(new Date(board.createdAt), {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })}
          </span>
        )}
        {isShared(board) && (
          <span className="shrink-0">
            {/* The avatars say it to those who see them. */}
            {board.role !== 'EDITOR' && (
              <span className="sr-only">
                {t('sharedWith', { names: names('EDITOR') })}
              </span>
            )}
            <AvatarStack
              size="sm"
              people={members.map((member) => ({
                id: member.id,
                initials: initials(member),
              }))}
            />
          </span>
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
