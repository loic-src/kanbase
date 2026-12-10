import { describe, expect, it } from 'vitest';
import {
  cardDropPosition,
  droppedPosition,
  movedPosition,
  positionBetween,
} from './position';

describe('positionBetween', () => {
  it('takes the middle of two neighbours', () => {
    expect(positionBetween(1, 2)).toBe(1.5);
  });

  it('goes one before the first, one after the last', () => {
    expect(positionBetween(undefined, 1)).toBe(0);
    expect(positionBetween(3, undefined)).toBe(4);
  });

  it('starts at 1 with no neighbour', () => {
    expect(positionBetween(undefined, undefined)).toBe(1);
  });
});

describe('movedPosition', () => {
  const lists = [{ position: 1 }, { position: 2 }, { position: 3 }];

  it('moves left, between the two lists before', () => {
    expect(movedPosition(lists, 2, -1)).toBe(1.5);
    expect(movedPosition(lists, 1, -1)).toBe(0);
  });

  it('moves right, between the two lists after', () => {
    expect(movedPosition(lists, 0, 1)).toBe(2.5);
    expect(movedPosition(lists, 1, 1)).toBe(4);
  });
});

describe('droppedPosition', () => {
  const items = [
    { id: 'a', position: 1 },
    { id: 'b', position: 2 },
    { id: 'c', position: 3 },
  ];

  it('goes between its new neighbours', () => {
    expect(droppedPosition(items, 'a', 1)).toBe(2.5);
  });

  it('goes one after the last, one before the first', () => {
    expect(droppedPosition(items, 'a', 2)).toBe(4);
    expect(droppedPosition(items, 'c', 0)).toBe(0);
  });

  it('is null when the item stays in its place', () => {
    expect(droppedPosition(items, 'b', 1)).toBeNull();
  });
});

describe('cardDropPosition', () => {
  // h is hidden by the filter (or archived): only a and b are shown.
  const cards = [
    { id: 'a', position: 1 },
    { id: 'h', position: 2 },
    { id: 'b', position: 3 },
  ];

  it('goes right after the shown card above, before a hidden one', () => {
    expect(cardDropPosition(cards, ['a', 'x', 'b'], 'x')).toBe(1.5);
  });

  it('at the top, goes right before the first shown card', () => {
    expect(cardDropPosition(cards, ['x', 'b'], 'x')).toBe(2.5);
  });

  it('with no shown card, goes after the last card', () => {
    expect(cardDropPosition(cards.slice(0, 2), ['x'], 'x')).toBe(3);
  });

  it('starts at 1 in an empty list', () => {
    expect(cardDropPosition([], ['x'], 'x')).toBe(1);
  });

  it('does not count the moved card as its own neighbour', () => {
    // b moved from the bottom to between a and h.
    expect(cardDropPosition(cards, ['a', 'b'], 'b')).toBe(1.5);
  });
});
