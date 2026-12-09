import type { Board } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import { boardHue, newestFirst } from './board-hue';

describe('boardHue', () => {
  it('sums the character codes of the id, modulo 8, from 1', () => {
    // 32 × '0' (48) + 4 × '-' (45) = 1716; 1716 % 8 = 4.
    expect(boardHue('00000000-0000-0000-0000-000000000000')).toBe(5);
    expect(boardHue('00000000-0000-0000-0000-000000000001')).toBe(6);
  });

  it('always gives one of the 8 hues', () => {
    for (let i = 0; i < 50; i++) {
      const hue = boardHue(crypto.randomUUID());
      expect(hue).toBeGreaterThanOrEqual(1);
      expect(hue).toBeLessThanOrEqual(8);
    }
  });
});

describe('newestFirst', () => {
  const board = (id: string, createdAt: string): Board => ({
    id,
    title: id,
    description: null,
    color: 'TURQUOISE',
    createdAt,
  });

  it('puts the newest board first, without changing the list it gets', () => {
    const boards = [
      board('old', '2026-11-01T10:00:00.000Z'),
      board('new', '2026-12-01T10:00:00.000Z'),
    ];
    expect(newestFirst(boards).map((b) => b.id)).toEqual(['new', 'old']);
    expect(boards.map((b) => b.id)).toEqual(['old', 'new']);
  });
});
