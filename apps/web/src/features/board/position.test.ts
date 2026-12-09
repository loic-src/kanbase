import { describe, expect, it } from 'vitest';
import { movedPosition, positionBetween } from './position';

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
