import type { BoardDetail } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import { richDoc } from '../../test/rich-text';
import type { BoardCard } from '../card/find-card';
import { archivedCards } from './archived-cards';

const card = (overrides: Partial<BoardCard>): BoardCard => ({
  id: 'c',
  listId: 'l1',
  title: 'Carte',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: true,
  checklist: [],
  ...overrides,
});

const board = (
  lists: Array<{ id: string; cards: BoardCard[] }>,
): BoardDetail => ({
  id: 'b1',
  title: 'Site',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: lists.map((list, index) => ({
    boardId: 'b1',
    title: `Liste ${index + 1}`,
    position: index + 1,
    color: 'RED',
    ...list,
  })),
});

const ids = (board: BoardDetail, query = '') =>
  archivedCards(board, query).map(({ card }) => card.id);

describe('archivedCards', () => {
  it('keeps the archived cards only, in the order of the board', () => {
    const shown = board([
      {
        id: 'l1',
        cards: [
          card({ id: 'a', position: 1 }),
          card({ id: 'b', position: 2, archived: false }),
          card({ id: 'c', position: 3 }),
        ],
      },
      { id: 'l2', cards: [card({ id: 'd', listId: 'l2' })] },
    ]);
    expect(ids(shown)).toEqual(['a', 'c', 'd']);
  });

  it('gives each card its list', () => {
    const shown = board([{ id: 'l1', cards: [card({ id: 'a' })] }]);
    expect(archivedCards(shown, '')[0]!.list.title).toBe('Liste 1');
  });

  it('finds the query in the title, case and accents ignored', () => {
    const shown = board([
      {
        id: 'l1',
        cards: [
          card({ id: 'a', title: 'Page Tarifs, première version' }),
          card({ id: 'b', title: 'Comparer trois hébergeurs' }),
        ],
      },
    ]);
    expect(ids(shown, 'PAGE')).toEqual(['a']);
    expect(ids(shown, 'premiere')).toEqual(['a']);
  });

  it('finds the query in the description too', () => {
    const shown = board([
      {
        id: 'l1',
        cards: [
          card({
            id: 'a',
            title: 'Envoyer',
            description: richDoc('devis client'),
          }),
          card({ id: 'b', title: 'Autre' }),
        ],
      },
    ]);
    expect(ids(shown, 'devis')).toEqual(['a']);
  });
});
