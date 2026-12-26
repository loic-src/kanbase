import type { Board, BoardRole } from '@kanbase/shared';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { BoardTile } from './board-tile';

const accounts: Board = {
  id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90',
  title: 'Accounts 2026',
  description: 'Invoices and expenses.',
  color: 'TURQUOISE',
  createdAt: '2026-11-12T10:00:00.000Z',
};

const onEdit = vi.fn();
const onRemove = vi.fn();

const inList = (board: Board, locale: 'fr' | 'en' = 'en') =>
  renderIntl(
    <ul>
      <BoardTile board={board} onEdit={onEdit} onRemove={onRemove} />
    </ul>,
    locale,
  );

const openMenu = (name = 'Actions for board Accounts 2026') => {
  const button = screen.getByRole('button', { name });
  fireEvent.keyDown(button, { key: 'Enter' });
  return button;
};

describe('BoardTile', () => {
  it('links to the board by its title', () => {
    inList(accounts);
    const link = screen.getByRole('link', { name: 'Accounts 2026' });
    expect(link.getAttribute('href')).toBe(`/boards/${accounts.id}`);
  });

  it('shows the description from a little before a match found far in it', () => {
    const long = {
      ...accounts,
      description:
        'Invoices, expense reports, business trips, subscriptions, suppliers and yearly accounts.',
    };
    renderIntl(
      <ul>
        <BoardTile
          board={long}
          query="accounts"
          onEdit={onEdit}
          onRemove={onRemove}
        />
      </ul>,
    );
    expect(screen.getByText(/yearly/).textContent).toBe(
      '… suppliers and yearly accounts.',
    );
  });

  it('gives the creation date in the language shown', () => {
    inList(accounts);
    expect(screen.getByText('Created on Nov 12, 2026')).toBeTruthy();
    inList(accounts, 'fr');
    expect(screen.getByText('Créé le 12 nov. 2026')).toBeTruthy();
  });

  it('shows the description, or says that there is none', () => {
    inList(accounts);
    expect(screen.getByText('Invoices and expenses.')).toBeTruthy();
    expect(screen.queryByText('No description')).toBeNull();
    inList({ ...accounts, id: 'b2', description: null });
    expect(screen.getByText('No description')).toBeTruthy();
  });

  it('writes its title in its color band, the description then the date below', () => {
    const { container } = inList(accounts);
    const band = container.querySelector('[data-slot="board-cover"]');
    const link = screen.getByRole('link', { name: 'Accounts 2026' });
    expect(band?.contains(link)).toBe(true);
    expect(band?.getAttribute('aria-hidden')).toBeNull();
    expect(band?.textContent).toBe('Accounts 2026');
    expect(container.querySelector('li')?.textContent).toContain(
      'Invoices and expenses.Created on Nov 12, 2026',
    );
  });

  it('has no icon, only its color band', () => {
    const { container } = inList(accounts);
    expect(container.querySelector('li > :not(button) svg')).toBeNull();
  });

  it('says whose board is shared', () => {
    const person = (id: string, firstName: string, role: BoardRole) => ({
      id,
      firstName,
      lastName: 'Martin',
      email: `${id}@example.com`,
      role,
    });
    const members = [
      person('u1', 'Lea', 'OWNER'),
      person('u2', 'Hugo', 'EDITOR'),
    ];
    const { container, unmount } = inList({
      ...accounts,
      role: 'OWNER',
      members,
    });
    expect(container.textContent).toContain('LMHM');
    expect(screen.getByText('Shared with Hugo Martin')).toBeTruthy();
    unmount();
    inList({ ...accounts, role: 'EDITOR', members });
    expect(screen.getByText('Shared by Lea Martin')).toBeTruthy();
  });

  it('shows nobody on a board of one’s own', () => {
    inList({ ...accounts, role: 'OWNER', members: [] });
    expect(screen.queryByText(/^Shared/)).toBeNull();
  });

  it('has a menu named after the board, outside its link', () => {
    inList(accounts);
    const button = screen.getByRole('button', {
      name: 'Actions for board Accounts 2026',
    });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.closest('a')).toBeNull();
  });

  it('offers to edit or delete the board', () => {
    inList(accounts);
    openMenu();
    const items = screen
      .getAllByRole('menuitem')
      .map((item) => item.textContent);
    expect(items).toEqual(['Edit…', 'Delete']);
  });

  it('asks the page to edit the board, giving the menu button', () => {
    onEdit.mockReset();
    inList(accounts);
    const button = openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit…' }));
    expect(onEdit).toHaveBeenCalledWith(accounts, button);
  });

  it('asks the page to delete the board, giving the menu button', () => {
    onRemove.mockReset();
    inList(accounts);
    const button = openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onRemove).toHaveBeenCalledWith(accounts, button);
  });

  it('takes its color from the board', () => {
    // Its id would give hue 7 (pink): the stored color wins.
    const { container } = inList({ ...accounts, color: 'BLUE' });
    const tile = container.querySelector('li');
    expect(tile?.style.getPropertyValue('--board-color')).toBe(
      'var(--board-5)',
    );
  });

  it('keeps a long word inside the tile', () => {
    inList({ ...accounts, title: 'a'.repeat(100) });
    const link = screen.getByRole('link', { name: 'a'.repeat(100) });
    expect(link.className).toContain('wrap-anywhere');
  });

  it('keeps a long word of the description inside the tile', () => {
    inList({ ...accounts, description: 'b'.repeat(280) });
    expect(screen.getByText('b'.repeat(280)).className).toContain(
      'wrap-anywhere',
    );
  });
});
