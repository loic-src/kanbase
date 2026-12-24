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

const accounts = board(
  'Café accounts 2026',
  '2026-11-12T10:00:00.000Z',
  'Invoices and expenses.',
);
const site = board('Studio website', '2026-12-01T10:00:00.000Z');
const project2 = board('Project 2', '2026-10-01T10:00:00.000Z');
const project10 = board('project 10', '2026-09-01T10:00:00.000Z');

const titles = (boards: Board[]) => boards.map((b) => b.title);

describe('filterBoards', () => {
  it('keeps every board for a blank query', () => {
    expect(filterBoards([accounts, site], '  ')).toEqual([accounts, site]);
  });

  it('ignores case and accents', () => {
    expect(titles(filterBoards([accounts, site], 'CAFE'))).toEqual([
      'Café accounts 2026',
    ]);
    expect(titles(filterBoards([accounts, site], 'accounts'))).toEqual([
      'Café accounts 2026',
    ]);
  });

  it('searches the description too', () => {
    expect(titles(filterBoards([accounts, site], 'and exp'))).toEqual([
      'Café accounts 2026',
    ]);
  });

  it('trims the query', () => {
    expect(titles(filterBoards([accounts, site], ' studio '))).toEqual([
      'Studio website',
    ]);
  });

  it('finds nothing when nothing matches', () => {
    expect(filterBoards([accounts, site], 'quote')).toEqual([]);
  });
});

describe('sortBoards', () => {
  const all = [accounts, site, project2, project10];

  it('puts the newest first', () => {
    expect(titles(sortBoards(all, 'newest', 'en'))).toEqual([
      'Studio website',
      'Café accounts 2026',
      'Project 2',
      'project 10',
    ]);
  });

  it('puts the oldest first', () => {
    expect(titles(sortBoards(all, 'oldest', 'en'))).toEqual([
      'project 10',
      'Project 2',
      'Café accounts 2026',
      'Studio website',
    ]);
  });

  it('sorts by name, ignoring case, numbers in order', () => {
    expect(titles(sortBoards(all, 'name', 'en'))).toEqual([
      'Café accounts 2026',
      'Project 2',
      'project 10',
      'Studio website',
    ]);
  });

  it('leaves its input untouched', () => {
    const input = [accounts, site];
    sortBoards(input, 'oldest', 'en');
    expect(input).toEqual([accounts, site]);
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
  const colored = (id: string, createdAt: string, color: Board['color']) => ({
    ...board(id, createdAt),
    color,
  });

  it('is turquoise without boards, or before they are loaded', () => {
    expect(nextBoardColor(undefined)).toBe('TURQUOISE');
    expect(nextBoardColor([])).toBe('TURQUOISE');
  });

  it("is the color after the newest board's", () => {
    expect(
      nextBoardColor([
        colored('a', '2026-12-01T10:00:00.000Z', 'BLUE'),
        colored('b', '2026-11-01T10:00:00.000Z', 'PINK'),
      ]),
    ).toBe('GREEN');
    expect(
      nextBoardColor([colored('a', '2026-12-01T10:00:00.000Z', 'GRAY')]),
    ).toBe('TURQUOISE');
  });

  it('breaks a tie of creation dates by id, as the API does', () => {
    const at = '2026-12-01T10:00:00.000Z';
    expect(
      nextBoardColor([colored('b', at, 'BLUE'), colored('a', at, 'PINK')]),
    ).toBe('GREEN');
    expect(
      nextBoardColor([colored('a', at, 'PINK'), colored('b', at, 'BLUE')]),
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
