import { describe, expect, it } from 'vitest';
import {
  keyboardTarget,
  landing,
  moveCardOver,
  moveList,
  orderOf,
  type Order,
} from './drag-order';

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

describe('keyboardTarget', () => {
  // a is dragged; within its list the order only changes once dropped.
  it('goes to the next or previous card of the list', () => {
    expect(keyboardTarget(order, 'a', 'a', 'ArrowDown')).toBe('b');
    expect(keyboardTarget(order, 'a', 'b', 'ArrowDown')).toBe('c');
    expect(keyboardTarget(order, 'a', 'c', 'ArrowUp')).toBe('b');
  });

  it('stays at the ends of a list', () => {
    expect(keyboardTarget(order, 'a', 'a', 'ArrowUp')).toBeNull();
    expect(keyboardTarget(order, 'a', 'c', 'ArrowDown')).toBeNull();
  });

  it('goes to the card at the same height in the next list, or its last', () => {
    expect(keyboardTarget(order, 'a', 'a', 'ArrowRight')).toBe('d');
    expect(keyboardTarget(order, 'c', 'c', 'ArrowRight')).toBe('d');
    expect(keyboardTarget(order, 'd', 'd', 'ArrowLeft')).toBe('a');
  });

  it('goes to a list with no card', () => {
    const moved = moveCardOver(order, 'd', 'a', false);
    expect(keyboardTarget(moved, 'd', 'd', 'ArrowRight')).toBe('l2');
  });

  it('stays at the first and last lists', () => {
    expect(keyboardTarget(order, 'a', 'a', 'ArrowLeft')).toBeNull();
    const last = moveCardOver(order, 'a', 'l3', true);
    expect(keyboardTarget(last, 'a', 'l3', 'ArrowRight')).toBeNull();
  });

  it('ignores other keys', () => {
    expect(keyboardTarget(order, 'a', 'a', 'KeyA')).toBeNull();
  });
});

describe('landing', () => {
  it('is where the card shows once it entered a list by this card', () => {
    // b entered l2 below d: it shows after d, and lands there.
    const entered = moveCardOver(order, 'b', 'd', false, true);
    expect(landing(entered, 'b', 'd', false, 'd').cards.l2).toEqual(['d', 'b']);
  });

  it('within its list, takes the place of the card it is over', () => {
    expect(landing(order, 'a', 'c', false, null).cards.l1).toEqual([
      'b',
      'c',
      'a',
    ]);
    const entered = moveCardOver(order, 'b', 'd', false, true);
    expect(landing(entered, 'b', 'd', false, null).cards.l2).toEqual([
      'b',
      'd',
    ]);
  });
});
