import { describe, expect, it } from 'vitest';
import { moveCardOver, moveList, orderOf, type Order } from './drag-order';

const order: Order = {
  lists: ['l1', 'l2', 'l3'],
  cards: { l1: ['a', 'b', 'c'], l2: ['d'], l3: [] },
};

describe('orderOf', () => {
  it('takes the lists in order and the cards each list shows', () => {
    const lists = [
      { id: 'l1', cards: [{ id: 'a' }, { id: 'h' }] },
      { id: 'l2', cards: [] },
    ];
    expect(orderOf(lists, (list) => list.cards.slice(0, 1))).toEqual({
      lists: ['l1', 'l2'],
      cards: { l1: ['a'], l2: [] },
    });
  });
});

describe('moveCardOver', () => {
  it('reorders a card in its list', () => {
    expect(moveCardOver(order, 'a', 'c', false).cards.l1).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(moveCardOver(order, 'c', 'a', false).cards.l1).toEqual([
      'c',
      'a',
      'b',
    ]);
  });

  it('goes before the card it is over in another list, or after it', () => {
    const before = moveCardOver(order, 'b', 'd', false);
    expect(before.cards.l1).toEqual(['a', 'c']);
    expect(before.cards.l2).toEqual(['b', 'd']);
    expect(moveCardOver(order, 'b', 'd', false, true).cards.l2).toEqual([
      'd',
      'b',
    ]);
  });

  it('goes at the end of a list it is over', () => {
    expect(moveCardOver(order, 'a', 'l3', true).cards).toEqual({
      l1: ['b', 'c'],
      l2: ['d'],
      l3: ['a'],
    });
    expect(moveCardOver(order, 'a', 'l2', true).cards.l2).toEqual(['d', 'a']);
  });

  it('stays where it is over its own list', () => {
    expect(moveCardOver(order, 'a', 'l1', true)).toBe(order);
  });

  it('leaves the order alone for unknown ids', () => {
    expect(moveCardOver(order, 'x', 'a', false)).toBe(order);
    expect(moveCardOver(order, 'a', 'x', false)).toBe(order);
  });
});

describe('moveList', () => {
  it('takes the place of the list it is over', () => {
    expect(moveList(order, 'l1', 'l3').lists).toEqual(['l2', 'l3', 'l1']);
    expect(moveList(order, 'l3', 'l1').lists).toEqual(['l3', 'l1', 'l2']);
  });

  it('leaves the order alone for unknown ids', () => {
    expect(moveList(order, 'l1', 'x')).toBe(order);
  });
});
