'use client';

import type { BoardDetail } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useId, type CSSProperties } from 'react';
import { Count } from '../../components/ui/count';
import { BoardCardItem } from './board-card-item';
import type { BoardCard } from './card-filter';

/**
 * A list as a column (design system kb-list): its slab in the colour of its
 * place (turquoise, red, orange, again), title, count, then its cards. The
 * caller passes the cards to show (filtered, without the archived ones).
 */
export function ListColumn({
  list,
  cards,
  index,
}: {
  list: BoardDetail['lists'][number];
  cards: BoardCard[];
  index: number;
}) {
  const t = useTranslations('Board');
  const titleId = useId();
  const colour = {
    '--list-color': `var(--list-${(index % 3) + 1})`,
  } as CSSProperties;

  return (
    <section
      aria-labelledby={titleId}
      style={colour}
      className="flex w-72 shrink-0 flex-col gap-2.5 rounded-lg border border-edge bg-column px-3 pt-3 pb-3.5 text-ink"
    >
      <div className="flex items-center gap-2.5 pt-0.5 pb-1 pl-0.5">
        <span aria-hidden className="list-slab" />
        <h2
          id={titleId}
          className="m-0 flex-1 text-[15px]/5 font-extrabold tracking-[-0.01em] wrap-anywhere"
        >
          {list.title}
        </h2>
        <Count>
          {cards.length}
          <span className="sr-only">
            {' '}
            {t('cardCount', { count: cards.length })}
          </span>
        </Count>
      </div>
      {cards.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {cards.map((card) => (
            <BoardCardItem key={card.id} card={card} />
          ))}
        </ul>
      )}
    </section>
  );
}
