import type { Board } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import {
  filterBoards,
  isBoardSort,
  newestFirst,
  nextBoardColor,
  sortBoards,
} from './board-list';

const board = (
  title: string,
  createdAt: string,
  description: string | null = null,
): Board => ({ id: title, title, description, color: 'TURQUOISE', createdAt });

const compta = board(
  'Comptabilité 2026',
  '2026-11-12T10:00:00.000Z',
  'Factures et notes de frais.',
);
const site = board('Site du studio', '2026-12-01T10:00:00.000Z');
const projet2 = board('Projet 2', '2026-10-01T10:00:00.000Z');
const projet10 = board('projet 10', '2026-09-01T10:00:00.000Z');

const titles = (boards: Board[]) => boards.map((b) => b.title);

describe('filterBoards', () => {
  it('keeps every board for a blank query', () => {
    expect(filterBoards([compta, site], '  ')).toEqual([compta, site]);
  });

  it('ignores case and accents', () => {
    expect(titles(filterBoards([compta, site], 'COMPTABILITE'))).toEqual([
      'Comptabilité 2026',
    ]);
    expect(titles(filterBoards([compta, site], 'compta'))).toEqual([
      'Comptabilité 2026',
    ]);
  });

  it('searches the description too', () => {
    expect(titles(filterBoards([compta, site], 'notes de'))).toEqual([
      'Comptabilité 2026',
    ]);
  });

  it('trims the query', () => {
    expect(titles(filterBoards([compta, site], ' studio '))).toEqual([
      'Site du studio',
    ]);
  });

  it('finds nothing when nothing matches', () => {
    expect(filterBoards([compta, site], 'devis')).toEqual([]);
  });
});

describe('sortBoards', () => {
  const all = [compta, site, projet2, projet10];

  it('puts the newest first', () => {
    expect(titles(sortBoards(all, 'newest', 'fr'))).toEqual([
      'Site du studio',
      'Comptabilité 2026',
      'Projet 2',
      'projet 10',
    ]);
  });

  it('puts the oldest first', () => {
    expect(titles(sortBoards(all, 'oldest', 'fr'))).toEqual([
      'projet 10',
      'Projet 2',
      'Comptabilité 2026',
      'Site du studio',
    ]);
  });

  it('sorts by name, ignoring case, numbers in order', () => {
    expect(titles(sortBoards(all, 'name', 'fr'))).toEqual([
      'Comptabilité 2026',
      'Projet 2',
      'projet 10',
      'Site du studio',
    ]);
  });

  it('leaves its input untouched', () => {
    const input = [compta, site];
    sortBoards(input, 'oldest', 'fr');
    expect(input).toEqual([compta, site]);
  });
});

describe('isBoardSort', () => {
  it('accepts the three sorts only', () => {
    expect(['newest', 'oldest', 'name'].every(isBoardSort)).toBe(true);
    expect(isBoardSort('recent')).toBe(false);
    expect(isBoardSort(null)).toBe(false);
  });
});

describe('nextBoardColor', () => {
  const coloured = (id: string, createdAt: string, color: Board['color']) => ({
    ...board(id, createdAt),
    color,
  });

  it('is turquoise without boards, or before they are loaded', () => {
    expect(nextBoardColor(undefined)).toBe('TURQUOISE');
    expect(nextBoardColor([])).toBe('TURQUOISE');
  });

  it("is the colour after the newest board's", () => {
    expect(
      nextBoardColor([
        coloured('a', '2026-12-01T10:00:00.000Z', 'BLUE'),
        coloured('b', '2026-11-01T10:00:00.000Z', 'PINK'),
      ]),
    ).toBe('GREEN');
    expect(
      nextBoardColor([coloured('a', '2026-12-01T10:00:00.000Z', 'GRAY')]),
    ).toBe('TURQUOISE');
  });

  it('breaks a tie of creation dates by id, as the API does', () => {
    const at = '2026-12-01T10:00:00.000Z';
    expect(
      nextBoardColor([coloured('b', at, 'BLUE'), coloured('a', at, 'PINK')]),
    ).toBe('GREEN');
    expect(
      nextBoardColor([coloured('a', at, 'PINK'), coloured('b', at, 'BLUE')]),
    ).toBe('GREEN');
  });
});

describe('newestFirst', () => {
  const tile = (id: string, createdAt: string): Board => ({
    id,
    title: id,
    description: null,
    color: 'TURQUOISE',
    createdAt,
  });

  it('puts the newest board first, without changing the list it gets', () => {
    const boards = [
      tile('old', '2026-11-01T10:00:00.000Z'),
      tile('new', '2026-12-01T10:00:00.000Z'),
    ];
    expect(newestFirst(boards).map((b) => b.id)).toEqual(['new', 'old']);
    expect(boards.map((b) => b.id)).toEqual(['old', 'new']);
  });
});
