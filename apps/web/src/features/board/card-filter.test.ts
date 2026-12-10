import { describe, expect, it } from 'vitest';
import { richDoc } from '../../test/rich-text';
import { visibleCards, type BoardCard } from './card-filter';

const card = (overrides: Partial<BoardCard>): BoardCard => ({
  id: 'c',
  listId: 'l1',
  title: 'Carte',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist: [],
  ...overrides,
});

const all = { query: '', priority: 'ALL' } as const;
const ids = (cards: BoardCard[]) => cards.map((c) => c.id);

describe('visibleCards', () => {
  it('never shows an archived card, even a matching one', () => {
    const cards = [
      card({ id: 'a', title: 'Devis', archived: true }),
      card({ id: 'b', title: 'Devis' }),
    ];
    expect(ids(visibleCards(cards, all))).toEqual(['b']);
    expect(ids(visibleCards(cards, { ...all, query: 'devis' }))).toEqual(['b']);
  });

  it('finds the query in the description too, case and accents ignored', () => {
    const cards = [
      card({
        id: 'a',
        title: 'Envoyer',
        description: richDoc('Le DÉVIS', 'signé'),
      }),
      card({ id: 'b', title: 'Autre' }),
    ];
    expect(ids(visibleCards(cards, { ...all, query: 'devis' }))).toEqual(['a']);
  });

  it('hides cards without a priority once one is chosen', () => {
    const cards = [
      card({ id: 'a', priority: 'HIGH' }),
      card({ id: 'b', priority: null }),
    ];
    expect(ids(visibleCards(cards, { ...all, priority: 'HIGH' }))).toEqual([
      'a',
    ]);
    expect(ids(visibleCards(cards, all))).toEqual(['a', 'b']);
  });

  it('keeps only the chosen priority', () => {
    const cards = [
      card({ id: 'a', priority: 'HIGH' }),
      card({ id: 'b', priority: 'LOW' }),
      card({ id: 'c', priority: 'HIGH' }),
    ];
    expect(ids(visibleCards(cards, { ...all, priority: 'HIGH' }))).toEqual([
      'a',
      'c',
    ]);
  });

  it('keeps the order of the list', () => {
    const cards = [card({ id: 'b' }), card({ id: 'a' }), card({ id: 'c' })];
    expect(ids(visibleCards(cards, all))).toEqual(['b', 'a', 'c']);
  });

  it('shows the cards to keep whatever the filter, never archived ones', () => {
    const cards = [
      card({ id: 'a', title: 'Appeler', priority: 'LOW' }),
      card({ id: 'b', title: 'Devis', priority: 'HIGH' }),
      card({ id: 'c', title: 'Vieux', archived: true }),
    ];
    const filter = { query: 'devis', priority: 'HIGH' as const };
    expect(ids(visibleCards(cards, filter, new Set(['a', 'c'])))).toEqual([
      'a',
      'b',
    ]);
  });
});
