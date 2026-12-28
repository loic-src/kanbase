'use client';

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { BoardDetail, Card } from '@kanbase/shared';
import { ChevronDown, Plus } from 'lucide-react';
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
import { cn } from '../../lib/utils';
import { BoardCardItem } from './board-card-item';
import type { BoardCard } from './card-filter';
import { CardComposer } from './card-composer';
import { motion } from './drag-motion';

/**
 * A list as a column (design system kb-list): its slab in its own color
 * (it keeps it when it moves), title, count, then its cards and
 * "Add a card". The caller passes the cards to show (filtered,
 * without the archived ones) and says whether its field is the open one.
 * It is dragged by its header (pointer only: its "…" menu moves it from
 * the keyboard); its cards are dropped in it, even when it has none.
 * A chevron before its slab collapses it (`collapsed`, this browser's
 * choice), as on GitLab's boards: a narrow strip as tall as the board,
 * the chevron turned right, its slab, `count` (the cards the filter shows)
 * and its title written down the strip, which opens it again on a click
 * and still moves by drag.
 */

/** Down while the list is open, a quarter turn to the right once collapsed. */
function Chevron({ collapsed }: { collapsed: boolean }) {
  return (
    <ChevronDown
      aria-hidden
      strokeWidth={1.75}
      className={cn(
        'transition-transform duration-150 motion-reduce:transition-none',
        collapsed && '-rotate-90',
      )}
    />
  );
}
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
  collapsed = false,
  count,
  onToggleCollapsed,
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
  /** The list's "…" menu, at the end of its header. */
  actions?: ReactNode;
  /** Shown as a strip, without its cards (they are given as none). */
  collapsed?: boolean;
  /** The cards the filter shows, counted while collapsed. */
  count?: number;
  /** Collapses or opens it; without it, no button to do so. */
  onToggleCollapsed?: () => void;
}) {
  const t = useTranslations('Board');
  const titleId = useId();
  const color = {
    '--list-color': `var(--list-${colorHue(list.color)})`,
  } as CSSProperties;
  const addButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const {
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: list.id, data: { type: 'list' } });
  // Not the keyboard's: Space on the "…" button would pick the list up.
  const { onKeyDown: _keyboard, ...pointer } = listeners ?? {};

  useEffect(() => {
    if (!composing && refocus.current) {
      refocus.current = false;
      addButton.current?.focus();
    }
  }, [composing]);

  // The card just added, last, stays in sight above its field.
  const scroller = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (composing && scroller.current)
      scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [composing, cards.length]);

  const style = {
    ...color,
    transform: CSS.Translate.toString(transform),
    transition: motion() ? transition : undefined,
  };

  if (collapsed) {
    const shown = count ?? cards.length;
    return (
      <section
        ref={setNodeRef}
        aria-labelledby={titleId}
        style={style}
        className={cn(
          'relative flex w-11 shrink-0 flex-col items-center gap-2.5 self-stretch rounded-lg text-ink',
          isDragging
            ? 'drag-drop pb-[13px]'
            : 'overflow-clip border border-edge bg-column pb-3.5 has-[button:hover]:bg-card',
        )}
      >
        <span className="list-band flex w-full flex-col items-center gap-2.5 py-3">
          <span className="flex size-7 items-center justify-center text-ink-muted [&_svg]:size-4">
            <Chevron collapsed />
          </span>
          <span aria-hidden className="list-slab" />
          <Count>
            {shown}
            <span className="sr-only"> {t('cardCount', { count: shown })}</span>
          </Count>
        </span>
        <h2
          id={titleId}
          className="m-0 max-h-72 overflow-hidden text-[15px]/5 font-extrabold tracking-[-0.01em] text-ellipsis whitespace-nowrap [writing-mode:vertical-rl]"
        >
          {list.title}
        </h2>
        {/* The whole strip opens it (and drags it, by the pointer). */}
        <button
          ref={setActivatorNodeRef}
          {...pointer}
          type="button"
          data-list-toggle={list.id}
          aria-expanded={false}
          aria-label={t('expandList', { title: list.title })}
          onClick={onToggleCollapsed}
          className="absolute inset-0 cursor-pointer touch-manipulation rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
      </section>
    );
  }

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={titleId}
      style={style}
      className={cn(
        'flex max-h-full w-72 shrink-0 flex-col gap-2.5 rounded-lg text-ink',
        // Its place while dragged: a 2 px border, the padding 1 px less.
        isDragging
          ? 'drag-drop px-[11px] pt-[11px] pb-[13px]'
          : 'overflow-clip border border-edge bg-column px-3 pt-3 pb-3.5',
      )}
    >
      <div
        ref={setActivatorNodeRef}
        {...pointer}
        className="list-band -mx-3 -mt-3 flex shrink-0 cursor-grab touch-manipulation items-center gap-2.5 py-2.5 pr-3 pl-3.5"
      >
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="sm"
            icon
            data-list-toggle={list.id}
            aria-expanded
            aria-label={t('collapseList', { title: list.title })}
            onClick={onToggleCollapsed}
            className="-mr-1 -ml-1.5"
          >
            <Chevron collapsed={false} />
          </Button>
        )}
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
      <SortableContext
        items={cards.map((card) => card.id)}
        strategy={verticalListSortingStrategy}
      >
        {cards.length > 0 ? (
          // The cards alone scroll. As wide as the list, so that it cuts
          // neither their shadows nor their focus ring.
          <ul
            ref={scroller}
            className="-mx-3 -my-1 flex min-h-0 list-none flex-col gap-2 overflow-y-auto px-3 py-1"
          >
            {cards.map((card) => (
              <BoardCardItem
                key={card.id}
                card={card}
                done={list.done}
                href={cardHref(card.id)}
                onOpen={() => onOpenCard(card.id)}
              />
            ))}
          </ul>
        ) : (
          !composing && (
            <p
              aria-hidden
              className="m-0 flex h-16 items-center justify-center rounded-lg border-[1.5px] border-dashed border-[color-mix(in_srgb,var(--list-color)_45%,var(--line-strong))] text-[13px]/5 font-medium text-ink-muted"
            >
              {t('dropHere')}
            </p>
          )
        )}
      </SortableContext>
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
          className="w-full shrink-0 justify-start rounded-lg px-2 not-disabled:hover:bg-card not-disabled:hover:text-ink"
        >
          <Plus aria-hidden strokeWidth={1.75} />
          {t('addCard')}
        </Button>
      )}
    </section>
  );
}
