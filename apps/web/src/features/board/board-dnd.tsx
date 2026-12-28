'use client';

import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import type { BoardDetail } from '@kanbase/shared';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Count } from '../../components/ui/count';
import { isTechnicalError } from '../../lib/api-errors';
import { colorHue } from '../../lib/colors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { cn } from '../../lib/utils';
import { CardPreview } from './board-card-item';
import type { BoardCard } from './card-filter';
import {
  keyboardTarget,
  landing,
  moveCardOver,
  moveList,
  orderOf,
  type Order,
} from './drag-order';
import { cardDropPosition, droppedPosition } from './position';
import { useMoveCard, useMoveList } from './queries';

type List = BoardDetail['lists'][number];
export type Column = { list: List; cards: BoardCard[] };

const typeOf = (data: { current?: Record<string, unknown> } | undefined) =>
  data?.current?.type as 'card' | 'list' | undefined;

const listOf = (order: Order, cardId: UniqueIdentifier) =>
  order.lists.find((list) => order.cards[list]?.includes(String(cardId)));

/**
 * Drag and drop on a board: lists by their header, cards within and across
 * lists (by the pointer, a press and hold on a touch screen, or Space then
 * the arrows). While something is dragged the columns follow the drag;
 * once it is dropped the move is sent and shown at once (`useMoveCard`,
 * `useMoveList`). `shown` gives the cards a list shows (the filter's); a
 * card dropped among them goes right after the one above it.
 */
export function BoardDnd({
  boardId,
  lists,
  shown,
  collapsedCount = () => null,
  children,
}: {
  boardId: string;
  lists: List[];
  shown: (list: List) => BoardCard[];
  /**
   * For a collapsed list, the count its strip shows (its lifted copy is a
   * strip too: dnd-kit finds where it goes from that copy's box); null for
   * an open one.
   */
  collapsedCount?: (list: List) => number | null;
  children: (columns: Column[]) => ReactNode;
}) {
  const t = useTranslations('Board');
  const moveCard = useMoveCard(boardId);
  const moveListTo = useMoveList(boardId);
  const { fail, clear } = useFailureToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [active, setActive] = useState<{ id: string; type: 'card' | 'list' }>();
  // Set once a move is sent: the drag's order stays until the board shows it.
  const settling = useRef(false);
  const startOrder = useRef<Order | null>(null);
  // The drag's order for dnd-kit's callbacks (collisions, announcements).
  const orderNow = useRef<Order | null>(null);
  const entered = useRef<string | null>(null);
  useLayoutEffect(() => {
    orderNow.current = order;
  }, [order]);

  useEffect(() => {
    if (!settling.current) return;
    settling.current = false;
    setOrder(null);
  }, [lists]);

  const cardsById = useMemo(
    () =>
      new Map(
        lists.flatMap((list) => list.cards).map((card) => [card.id, card]),
      ),
    [lists],
  );
  const listsById = useMemo(
    () => new Map(lists.map((list) => [list.id, list])),
    [lists],
  );
  const columns: Column[] = order
    ? order.lists.flatMap((id) => {
        const list = listsById.get(id);
        if (!list) return [];
        const cards = (order.cards[id] ?? []).flatMap((cardId) => {
          const card = cardsById.get(cardId);
          return card ? [card] : [];
        });
        return [{ list, cards }];
      })
    : lists.map((list) => ({ list, cards: shown(list) }));

  // The arrows follow the board's order, not the cards' rectangles (the
  // lifted card is tilted: its box overlaps its neighbors').
  const keyboardCoordinates: KeyboardCoordinateGetter = (
    event,
    { context: { active, over, droppableRects, collisionRect } },
  ) => {
    const current = orderNow.current;
    if (!active || !collisionRect || !current) return undefined;
    if (!event.code.startsWith('Arrow')) return undefined;
    event.preventDefault();
    const id = String(active.id);
    const target = keyboardTarget(
      current,
      id,
      String(over?.id ?? id),
      event.code,
    );
    const rect = target === null ? undefined : droppableRects.get(target);
    if (!target || !rect) return undefined;
    // Down its own list, the card takes the place of the one below:
    // aligned on its bottom, as dnd-kit's sortable does.
    const cards = current.cards[listOf(current, id) ?? ''] ?? [];
    const below =
      cards.includes(target) && cards.indexOf(target) > cards.indexOf(id);
    return {
      x: rect.left,
      y: rect.top + (below ? rect.height - collisionRect.height : 0),
    };
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      keyboardCodes: {
        start: ['Space'],
        cancel: ['Escape'],
        end: ['Space', 'Enter'],
      },
    }),
  );

  // A list goes among lists. A card goes over the cards of the list it is
  // over (the nearest one), or over the list itself when it shows none.
  const collisions: CollisionDetection = (args) => {
    const type = typeOf(args.active.data);
    const of = (kind: 'card' | 'list') =>
      args.droppableContainers.filter(
        (container) => typeOf(container.data) === kind,
      );
    if (type === 'list')
      return closestCenter({ ...args, droppableContainers: of('list') });
    const current = orderNow.current;
    const pointer = pointerWithin(args);
    const hits = pointer.length > 0 ? pointer : rectIntersection(args);
    const hit = hits[0];
    if (!hit || !current) return closestCorners(args);
    const listId = current.lists.includes(String(hit.id))
      ? String(hit.id)
      : listOf(current, hit.id);
    if (!listId) return closestCorners(args);
    const cards = of('card').filter((container) =>
      current.cards[listId]?.includes(String(container.id)),
    );
    return cards.length > 0
      ? closestCenter({ ...args, droppableContainers: cards })
      : [{ id: listId }];
  };

  const reset = () => {
    setActive(undefined);
    setOrder(null);
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const type = typeOf(active.data);
    if (!type) return;
    const start = orderOf(lists, shown);
    settling.current = false;
    startOrder.current = start;
    // At once: an arrow key may come before the next render.
    orderNow.current = start;
    entered.current = null;
    setOrder(start);
    setActive({ id: String(active.id), type });
  };

  // Across lists, the card changes list as it goes (its new list makes
  // room for it); within a list, the sortable strategy does.
  // `entered` is the card it entered another list by: right then, the card
  // shows where it lands (see `landing`).
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || typeOf(active.data) !== 'card') return;
    entered.current = null;
    const current = orderNow.current;
    if (!current) return;
    const overIsList = typeOf(over.data) === 'list';
    const from = listOf(current, active.id);
    const to = overIsList ? String(over.id) : listOf(current, over.id);
    if (!from || !to || from === to) return;
    const translated = active.rect.current.translated;
    const after =
      !overIsList &&
      !!translated &&
      translated.top > over.rect.top + over.rect.height / 2;
    const next = moveCardOver(
      current,
      String(active.id),
      String(over.id),
      overIsList,
      after,
    );
    if (!overIsList) entered.current = String(over.id);
    // At once: the announcement that follows reads it.
    orderNow.current = next;
    setOrder(next);
  };

  const sendCard = (move: { id: string; listId: string; position: number }) =>
    void moveCard.mutateAsync(move).then(
      () => clear('cardMove'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail('cardMove', () => sendCard(move));
        else clear('cardMove');
      },
    );
  const sendList = (move: { id: string; position: number }) =>
    void moveListTo.mutateAsync(move).then(
      () => clear('listMove'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail('listMove', () => sendList(move));
        else clear('listMove');
      },
    );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = orderNow.current;
    const start = startOrder.current;
    setActive(undefined);
    if (!over || !current || !start) return reset();
    const id = String(active.id);
    if (typeOf(active.data) === 'list') {
      const final = moveList(current, id, String(over.id));
      // The lists in the drag's order (the board may have reloaded since).
      const position = droppedPosition(
        start.lists.flatMap((listId) => listsById.get(listId) ?? []),
        id,
        final.lists.indexOf(id),
      );
      if (position === null) return reset();
      setOrder(final);
      settling.current = true;
      sendList({ id, position });
      return;
    }
    const final = landing(
      current,
      id,
      String(over.id),
      typeOf(over.data) === 'list',
      entered.current,
    );
    const listId = listOf(final, id);
    const list = listId && listsById.get(listId);
    if (!list) return reset();
    const shownNow = final.cards[list.id]!;
    if (
      listOf(start, id) === list.id &&
      start.cards[list.id]!.indexOf(id) === shownNow.indexOf(id)
    )
      return reset();
    setOrder(final);
    settling.current = true;
    sendCard({
      id,
      listId: list.id,
      position: cardDropPosition(list.cards, shownNow, id),
    });
  };

  // Where an item is in the drag's order: its list and place, counted from 1.
  const cardPlace = (
    id: UniqueIdentifier,
    over: { id: UniqueIdentifier; data: DragOverEvent['active']['data'] },
  ) => {
    const now = orderNow.current;
    const current =
      now &&
      landing(
        now,
        String(id),
        String(over.id),
        typeOf(over.data) === 'list',
        entered.current,
      );
    const listId = current && listOf(current, id);
    if (!current || !listId) return undefined;
    const cards = current.cards[listId]!;
    return {
      list: listsById.get(listId)?.title ?? '',
      position: cards.indexOf(String(id)) + 1,
      total: cards.length,
    };
  };
  const listPlace = (id: UniqueIdentifier, overId: UniqueIdentifier) => {
    const current = orderNow.current;
    if (!current) return undefined;
    const final = moveList(current, String(id), String(overId));
    return {
      position: final.lists.indexOf(String(id)) + 1,
      total: final.lists.length,
    };
  };
  const titleOf = (id: UniqueIdentifier, type?: 'card' | 'list') =>
    (type === 'list'
      ? listsById.get(String(id))?.title
      : cardsById.get(String(id))?.title) ?? '';

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      typeOf(active.data) === 'list'
        ? t('dragListPicked', { title: titleOf(active.id, 'list') })
        : t('dragCardPicked', { title: titleOf(active.id) }),
    onDragOver: ({ active, over }) => {
      if (!over) return undefined;
      if (typeOf(active.data) === 'list') {
        const place = listPlace(active.id, over.id);
        return (
          place &&
          t('dragListOver', { title: titleOf(active.id, 'list'), ...place })
        );
      }
      const place = cardPlace(active.id, over);
      return (
        place && t('dragCardOver', { title: titleOf(active.id), ...place })
      );
    },
    onDragEnd: ({ active, over }) => {
      if (!over) return t('dragCanceled');
      if (typeOf(active.data) === 'list') {
        const place = listPlace(active.id, over.id);
        return (
          place &&
          t('dragListDropped', { title: titleOf(active.id, 'list'), ...place })
        );
      }
      const place = cardPlace(active.id, over);
      return (
        place && t('dragCardDropped', { title: titleOf(active.id), ...place })
      );
    },
    onDragCancel: () => t('dragCanceled'),
  };

  const dragged =
    active &&
    (active.type === 'card'
      ? cardsById.get(active.id)
      : columns.find((column) => column.list.id === active.id));

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisions}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={reset}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t('dragInstructions') },
      }}
    >
      <SortableContext
        items={columns.map((column) => column.list.id)}
        strategy={horizontalListSortingStrategy}
      >
        {children(columns)}
      </SortableContext>
      {/* Read by useBoardWatch(): the board is not loaded again meanwhile. */}
      {active && <span hidden data-dragging="" />}
      <DragOverlay>
        {dragged &&
          ('list' in dragged ? (
            <ListPreview
              column={dragged}
              collapsedCount={collapsedCount(dragged.list)}
            />
          ) : (
            <CardPreview
              card={dragged}
              // Of the list it is over: its date changes as it enters.
              done={
                columns.find(({ cards }) => cards.includes(dragged))?.list.done
              }
            />
          ))}
      </DragOverlay>
    </DndContext>
  );
}

/**
 * The lifted copy of a list that follows the pointer while it is dragged:
 * a strip for a collapsed one, as on the board.
 */
function ListPreview({
  column: { list, cards },
  collapsedCount,
}: {
  column: Column;
  collapsedCount: number | null;
}) {
  const color = {
    '--list-color': `var(--list-${colorHue(list.color)})`,
  } as CSSProperties;
  if (collapsedCount !== null) {
    return (
      <div
        style={color}
        className="list-dragging flex w-11 flex-col items-center gap-2.5 overflow-clip rounded-lg bg-column pb-[13px] text-ink"
      >
        <span className="list-band flex w-full flex-col items-center gap-2.5 py-3">
          <span className="flex size-7 items-center justify-center text-ink-muted">
            <ChevronRight aria-hidden strokeWidth={1.75} className="size-4" />
          </span>
          <span aria-hidden className="list-slab" />
          <Count>{collapsedCount}</Count>
        </span>
        <span className="max-h-72 overflow-hidden text-[15px]/5 font-extrabold tracking-[-0.01em] text-ellipsis whitespace-nowrap [writing-mode:vertical-rl]">
          {list.title}
        </span>
      </div>
    );
  }
  return (
    <div
      style={color}
      className={cn(
        'flex max-h-full w-72 flex-col gap-2.5 overflow-clip rounded-lg bg-column px-[11px] pb-[13px] text-ink',
        'list-dragging',
      )}
    >
      <div className="list-band -mx-[11px] flex shrink-0 items-center gap-2.5 py-3 pr-3 pl-3.5">
        <span aria-hidden className="list-slab" />
        <span className="flex-1 text-[15px]/5 font-extrabold tracking-[-0.01em] wrap-anywhere">
          {list.title}
        </span>
        <Count>{cards.length}</Count>
      </div>
      {cards.map((card) => (
        <CardPreview key={card.id} card={card} done={list.done} flat />
      ))}
    </div>
  );
}
