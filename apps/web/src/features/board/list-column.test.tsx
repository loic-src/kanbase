import { fireEvent, screen, within } from '@testing-library/react';
import type { Color } from '@kanbase/shared';
import { describe, expect, it, vi } from 'vitest';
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
const cards = [card('c1', 'Quote'), card('c2', 'Mockup')];
const list = {
  id: 'l1',
  boardId: 'b1',
  title: 'To do',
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
    const region = screen.getByRole('region', { name: 'To do' });
    expect(
      within(region).getByRole('heading', { level: 2, name: 'To do' }),
    ).toBeTruthy();
  });

  it('counts and shows the cards it is given', () => {
    renderIntl(column(cards.slice(1)));
    const heading = screen.getByRole('heading', { name: 'To do' });
    expect(heading.parentElement?.textContent).toContain('1 card');
    const titles = screen
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(titles).toHaveLength(1);
    expect(titles[0]).toContain('Mockup');
  });

  it('takes the slab color from the list, not from its place', () => {
    renderIntl(column(cards, { ...list, color: 'BLUE' }));
    const region = screen.getByRole('region', { name: 'To do' });
    expect(region.style.getPropertyValue('--list-color')).toBe('var(--list-5)');
  });

  it('says where to drop a card while it has none', () => {
    const { rerender } = renderIntl(column([]));
    expect(screen.getByText('Drop a card here')).toBeTruthy();
    rerender(column());
    expect(screen.queryByText('Drop a card here')).toBeNull();
  });

  describe('collapsing', () => {
    const collapsible = (collapsed: boolean, onToggle = vi.fn()) => {
      renderIntl(
        <ListColumn
          boardId="b1"
          list={list}
          cards={collapsed ? [] : cards}
          count={cards.length}
          collapsed={collapsed}
          onToggleCollapsed={onToggle}
          composing={false}
          onCompose={() => {}}
          onCloseComposer={() => {}}
          onCardAdded={() => {}}
          cardHref={(id) => `/boards/b1?card=${id}`}
          onOpenCard={() => {}}
        />,
      );
      return onToggle;
    };

    it('collapses from a button in its header', () => {
      const onToggle = collapsible(false);
      const button = screen.getByRole('button', {
        name: 'Collapse list To do',
      });
      expect(button.getAttribute('aria-expanded')).toBe('true');
      fireEvent.click(button);
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('collapsed, it is a strip that still names the list and counts its cards', () => {
      collapsible(true);
      const region = screen.getByRole('region', { name: 'To do' });
      expect(region.textContent).toContain('2');
      expect(within(region).queryByRole('link')).toBeNull();
      expect(
        within(region).queryByRole('button', { name: /Add a card/ }),
      ).toBeNull();
    });

    it('opens again from anywhere on its strip', () => {
      const onToggle = collapsible(true);
      const strip = screen.getByRole('button', {
        name: 'Expand list To do',
      });
      expect(strip.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(strip);
      expect(onToggle).toHaveBeenCalledTimes(1);
    });
  });
});
