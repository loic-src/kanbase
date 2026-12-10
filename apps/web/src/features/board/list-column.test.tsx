import { screen, within } from '@testing-library/react';
import type { Color } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import type { BoardCard } from './card-filter';
import { ListColumn } from './list-column';

const card = (id: string, title: string): BoardCard => ({
  id,
  listId: 'l1',
  title,
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
  checklist: [],
});
const cards = [card('c1', 'Devis'), card('c2', 'Maquette')];
const list = {
  id: 'l1',
  boardId: 'b1',
  title: 'À faire',
  position: 1,
  color: 'TURQUOISE' as Color,
  cards,
};

const column = (shown = cards, shownList = list) => (
  <ListColumn
    boardId="b1"
    list={shownList}
    cards={shown}
    composing={false}
    onCompose={() => {}}
    onCloseComposer={() => {}}
    onCardAdded={() => {}}
    cardHref={(id) => `/boards/b1?card=${id}`}
    onOpenCard={() => {}}
  />
);

describe('ListColumn', () => {
  it('is a region named by its title, a level 2 heading', () => {
    renderIntl(column());
    const region = screen.getByRole('region', { name: 'À faire' });
    expect(
      within(region).getByRole('heading', { level: 2, name: 'À faire' }),
    ).toBeTruthy();
  });

  it('counts and shows the cards it is given', () => {
    renderIntl(column(cards.slice(1)));
    const heading = screen.getByRole('heading', { name: 'À faire' });
    expect(heading.parentElement?.textContent).toContain('1 carte');
    const titles = screen
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(titles).toHaveLength(1);
    expect(titles[0]).toContain('Maquette');
  });

  it('takes the slab colour from the list, not from its place', () => {
    renderIntl(column(cards, { ...list, color: 'BLUE' }));
    const region = screen.getByRole('region', { name: 'À faire' });
    expect(region.style.getPropertyValue('--list-color')).toBe('var(--list-5)');
  });
});
