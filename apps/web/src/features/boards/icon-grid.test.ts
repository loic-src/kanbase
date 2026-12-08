import { describe, expect, it } from 'vitest';
import { columnsFor, next } from './icon-grid';

// Order: 0 board, then 8 icons per group (1-8 work, 9-16 creation, ...).
describe('columnsFor', () => {
  it('fits 8 icons in the full 336 px panel', () => {
    expect(columnsFor(336)).toBe(8);
  });

  it('fits fewer icons in a narrower panel', () => {
    expect(columnsFor(300)).toBe(7);
    expect(columnsFor(268)).toBe(6);
  });

  it('keeps at least one column', () => {
    expect(columnsFor(0)).toBe(1);
  });
});

describe('next', () => {
  it('moves one row down with 8 columns', () => {
    expect(next(1, 'ArrowDown', 8)).toBe(9);
    expect(next(9, 'ArrowUp', 8)).toBe(1);
  });

  it('goes from the default icon to the first of the next row, and back', () => {
    expect(next(0, 'ArrowDown', 8)).toBe(1);
    expect(next(5, 'ArrowUp', 8)).toBe(0);
  });

  it('follows the rows of a group split by fewer columns', () => {
    // 7 columns: work is 1-7, then 8 alone; creation 9-15, then 16.
    expect(next(1, 'ArrowDown', 7)).toBe(8);
    expect(next(5, 'ArrowDown', 7)).toBe(8);
    expect(next(8, 'ArrowDown', 7)).toBe(9);
    expect(next(9, 'ArrowUp', 7)).toBe(8);
    expect(next(16, 'ArrowUp', 7)).toBe(9);
  });

  it('moves left and right in the order, and Home and End to the ends', () => {
    expect(next(1, 'ArrowRight', 7)).toBe(2);
    expect(next(1, 'ArrowLeft', 7)).toBe(0);
    expect(next(0, 'ArrowLeft', 7)).toBe(0);
    expect(next(3, 'End', 7)).toBe(40);
    expect(next(3, 'Home', 7)).toBe(0);
  });

  it('stays put at the top and bottom', () => {
    expect(next(0, 'ArrowUp', 8)).toBe(0);
    expect(next(40, 'ArrowDown', 8)).toBe(40);
  });
});
