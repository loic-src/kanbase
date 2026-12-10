'use client';

import type { BoardDetail, Card } from '@kanbase/shared';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import { colorHue } from '../../lib/colors';
import { BoardCardItem } from './board-card-item';
import type { BoardCard } from './card-filter';
import { CardComposer } from './card-composer';

/**
 * A list as a column (design system kb-list): its slab in its own colour
 * (it keeps it when it moves), title, count, then its cards and
 * « Ajouter une carte ». The caller passes the cards to show (filtered,
 * without the archived ones) and says whether its field is the open one.
 */
export function ListColumn({
  boardId,
  list,
  cards,
  composing,
  onCompose,
  onCloseComposer,
  onCardAdded,
  cardHref,
  onOpenCard,
  actions,
}: {
  boardId: string;
  list: BoardDetail['lists'][number];
  cards: BoardCard[];
  composing: boolean;
  onCompose: () => void;
  onCloseComposer: () => void;
  onCardAdded: (card: Card) => void;
  /** A card's address, which opens it. */
  cardHref: (cardId: string) => string;
  onOpenCard: (cardId: string) => void;
  /** The list's « … » menu, at the end of its header. */
  actions?: ReactNode;
}) {
  const t = useTranslations('Board');
  const titleId = useId();
  const colour = {
    '--list-color': `var(--list-${colorHue(list.color)})`,
  } as CSSProperties;
  const addButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (!composing && refocus.current) {
      refocus.current = false;
      addButton.current?.focus();
    }
  }, [composing]);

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
        {actions}
      </div>
      {cards.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {cards.map((card) => (
            <BoardCardItem
              key={card.id}
              card={card}
              href={cardHref(card.id)}
              onOpen={() => onOpenCard(card.id)}
            />
          ))}
        </ul>
      )}
      {composing ? (
        <CardComposer
          boardId={boardId}
          listId={list.id}
          onAdded={onCardAdded}
          onClose={(again) => {
            refocus.current = again;
            onCloseComposer();
          }}
        />
      ) : (
        <Button
          ref={addButton}
          data-add-card={list.id}
          variant="ghost"
          onClick={onCompose}
          className="w-full justify-start rounded-lg px-2 not-disabled:hover:bg-card not-disabled:hover:text-ink"
        >
          <Plus aria-hidden strokeWidth={1.75} />
          {t('addCard')}
        </Button>
      )}
    </section>
  );
}
