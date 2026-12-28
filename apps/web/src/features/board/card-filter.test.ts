import { describe, expect, it } from 'vitest';
import { richDoc } from '../../test/rich-text';
import {
  NOBODY,
  visibleCards,
  type BoardCard,
  type CardFilter,
} from './card-filter';

const card = (overrides: Partial<BoardCard>): BoardCard => ({
  id: 'c',
  listId: 'l1',
  title: 'Card',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist: [],
  ...overrides,
});

const all: CardFilter = {
  query: '',
  priorities: new Set(),
  people: new Set(),
};
const ids = (cards: BoardCard[]) => cards.map((c) => c.id);

describe('visibleCards', () => {
  it('never shows an archived card, even a matching one', () => {
    const cards = [
      card({ id: 'a', title: 'Quote', archived: true }),
      card({ id: 'b', title: 'Quote' }),
    ];
    expect(ids(visibleCards(cards, all))).toEqual(['b']);
    expect(ids(visibleCards(cards, { ...all, query: 'quote' }))).toEqual(['b']);
  });

  it('finds the query in the description too, case and accents ignored', () => {
    const cards = [
      card({
        id: 'a',
        title: 'Send',
        description: richDoc('The RÉSUMÉ', 'signed'),
      }),
      card({ id: 'b', title: 'Other' }),
    ];
    expect(ids(visibleCards(cards, { ...all, query: 'resume' }))).toEqual([
      'a',
    ]);
  });

  it('hides cards without a priority once one is chosen', () => {
    const cards = [
      card({ id: 'a', priority: 'HIGH' }),
      card({ id: 'b', priority: null }),
    ];
    expect(
      ids(visibleCards(cards, { ...all, priorities: new Set(['HIGH']) })),
    ).toEqual(['a']);
    expect(ids(visibleCards(cards, all))).toEqual(['a', 'b']);
  });

  it('keeps the chosen priorities only', () => {
    const cards = [
      card({ id: 'a', priority: 'HIGH' }),
      card({ id: 'b', priority: 'LOW' }),
      card({ id: 'c', priority: 'MEDIUM' }),
    ];
    const priorities = new Set(['HIGH', 'MEDIUM'] as const);
    expect(ids(visibleCards(cards, { ...all, priorities }))).toEqual([
      'a',
      'c',
    ]);
  });

  it('keeps the cards of any of the people chosen, nobody included', () => {
    const cards = [
      card({ id: 'a', assigneeIds: ['ada'] }),
      card({ id: 'b', assigneeIds: ['ada', 'grace'], priority: 'HIGH' }),
      card({ id: 'c', assigneeIds: ['linus'] }),
      card({ id: 'd', assigneeIds: [] }),
    ];
    const of = (...people: string[]) => ({ ...all, people: new Set(people) });
    expect(ids(visibleCards(cards, of('grace', 'linus')))).toEqual(['b', 'c']);
    expect(ids(visibleCards(cards, of(NOBODY)))).toEqual(['d']);
    expect(ids(visibleCards(cards, of(NOBODY, 'linus')))).toEqual(['c', 'd']);
    // And of the chosen priority.
    expect(
      ids(visibleCards(cards, { ...of('ada'), priorities: new Set(['HIGH']) })),
    ).toEqual(['b']);
  });

  it('keeps the order of the list', () => {
    const cards = [card({ id: 'b' }), card({ id: 'a' }), card({ id: 'c' })];
    expect(ids(visibleCards(cards, all))).toEqual(['b', 'a', 'c']);
  });

  it('shows the cards to keep whatever the filter, never archived ones', () => {
    const cards = [
      card({ id: 'a', title: 'Call', priority: 'LOW' }),
      card({ id: 'b', title: 'Quote', priority: 'HIGH' }),
      card({ id: 'c', title: 'Old', archived: true }),
    ];
    const filter: CardFilter = {
      ...all,
      query: 'quote',
      priorities: new Set(['HIGH']),
    };
    expect(ids(visibleCards(cards, filter, new Set(['a', 'c'])))).toEqual([
      'a',
      'b',
    ]);
  });
});
