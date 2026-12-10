import { arrayMove } from '@dnd-kit/sortable';

/** The board's order during a drag: its lists, and the cards each shows. */
export type Order = {
  lists: string[];
  cards: Record<string, string[]>;
};

export function orderOf<L extends { id: string }>(
  lists: readonly L[],
  shown: (list: L) => readonly { id: string }[],
): Order {
  return {
    lists: lists.map((list) => list.id),
    cards: Object.fromEntries(
      lists.map((list) => [list.id, shown(list).map((card) => card.id)]),
    ),
  };
}

const listOf = (order: Order, cardId: string) =>
  Object.keys(order.cards).find((list) => order.cards[list]!.includes(cardId));

/**
 * The order once the dragged card is over `overId`: a card (its place in
 * its list, or the place after it when `after`), or a list (its end).
 */
export function moveCardOver(
  order: Order,
  cardId: string,
  overId: string,
  overIsList: boolean,
  after = false,
): Order {
  const from = listOf(order, cardId);
  const to = overIsList ? overId : listOf(order, overId);
  if (!from || !to || !order.cards[to]) return order;
  const source = order.cards[from]!;
  if (from === to) {
    if (overIsList) return order;
    return {
      ...order,
      cards: {
        ...order.cards,
        [to]: arrayMove(source, source.indexOf(cardId), source.indexOf(overId)),
      },
    };
  }
  const target = order.cards[to]!;
  const index = overIsList
    ? target.length
    : target.indexOf(overId) + (after ? 1 : 0);
  return {
    ...order,
    cards: {
      ...order.cards,
      [from]: source.filter((id) => id !== cardId),
      [to]: target.toSpliced(index, 0, cardId),
    },
  };
}

/** The order once the dragged list takes the place of `overId`. */
export function moveList(order: Order, listId: string, overId: string): Order {
  const from = order.lists.indexOf(listId);
  const to = order.lists.indexOf(overId);
  if (from < 0 || to < 0) return order;
  return { ...order, lists: arrayMove(order.lists, from, to) };
}

/**
 * Where an arrow key takes the dragged card: the next or previous card of
 * its list (whose order changes only once dropped, so counted from the card
 * it is over), or the card at the same height in the list beside (its last
 * one, or the list itself when it shows none). Null: nowhere to go.
 */
export function keyboardTarget(
  order: Order,
  cardId: string,
  overId: string,
  code: string,
): string | null {
  const listId = listOf(order, cardId);
  if (!listId) return null;
  const cards = order.cards[listId]!;
  const index = cards.includes(overId)
    ? cards.indexOf(overId)
    : cards.indexOf(cardId);
  if (code === 'ArrowDown' || code === 'ArrowUp') {
    const next = index + (code === 'ArrowDown' ? 1 : -1);
    return cards[next] ?? null;
  }
  if (code !== 'ArrowRight' && code !== 'ArrowLeft') return null;
  const beside =
    order.lists[order.lists.indexOf(listId) + (code === 'ArrowRight' ? 1 : -1)];
  if (!beside) return null;
  const others = order.cards[beside]!.filter((id) => id !== cardId);
  return others[Math.min(index, others.length - 1)] ?? beside;
}

/**
 * The order if the card were dropped now, over `overId`. Right after it
 * entered another list by the card it is over (`entered`), it already shows
 * where it lands; otherwise, it takes that card's place (or a list's end).
 */
export function landing(
  order: Order,
  cardId: string,
  overId: string,
  overIsList: boolean,
  entered: string | null,
): Order {
  if (entered === overId) return order;
  return moveCardOver(order, cardId, overId, overIsList);
}
