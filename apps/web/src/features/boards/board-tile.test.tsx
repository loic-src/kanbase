import type { Board } from '@kanbase/shared';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { BoardTile } from './board-tile';

const compta: Board = {
  id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90',
  title: 'Comptabilité 2026',
  description: 'Factures et notes de frais.',
  color: 'TURQUOISE',
  createdAt: '2026-11-12T10:00:00.000Z',
};

const onEdit = vi.fn();
const onDelete = vi.fn();

const inList = (board: Board, locale: 'fr' | 'en' = 'fr') =>
  renderIntl(
    <ul>
      <BoardTile board={board} onEdit={onEdit} onDelete={onDelete} />
    </ul>,
    locale,
  );

const openMenu = (name = 'Actions du tableau Comptabilité 2026') => {
  const button = screen.getByRole('button', { name });
  fireEvent.keyDown(button, { key: 'Enter' });
  return button;
};

describe('BoardTile', () => {
  it('links to the board by its title', () => {
    inList(compta);
    const link = screen.getByRole('link', { name: 'Comptabilité 2026' });
    expect(link.getAttribute('href')).toBe(`/boards/${compta.id}`);
  });

  it('shows the description from a little before a match found far in it', () => {
    const long = {
      ...compta,
      description:
        'Factures, notes de frais, déplacements, abonnements, fournisseurs et compta annuelle.',
    };
    renderIntl(
      <ul>
        <BoardTile
          board={long}
          query="compta"
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </ul>,
    );
    expect(screen.getByText(/annuelle/).textContent).toBe(
      '… abonnements, fournisseurs et compta annuelle.',
    );
  });

  it('gives the creation date in the language shown', () => {
    inList(compta);
    expect(screen.getByText('Créé le 12 nov. 2026')).toBeTruthy();
    inList(compta, 'en');
    expect(screen.getByText('Created on Nov 12, 2026')).toBeTruthy();
  });

  it('shows the description only when there is one', () => {
    inList(compta);
    expect(screen.getByText('Factures et notes de frais.')).toBeTruthy();
    const { container } = inList({ ...compta, id: 'b2', description: null });
    expect(container.querySelector('p')).toBeNull();
  });

  it('writes its title in its colour band, the date and description below', () => {
    const { container } = inList(compta);
    const band = container.querySelector('[data-slot="board-cover"]');
    const link = screen.getByRole('link', { name: 'Comptabilité 2026' });
    expect(band?.contains(link)).toBe(true);
    expect(band?.getAttribute('aria-hidden')).toBeNull();
    expect(band?.textContent).toBe('Comptabilité 2026');
    expect(band?.nextElementSibling?.textContent).toBe(
      'Créé le 12 nov. 2026Factures et notes de frais.',
    );
  });

  it('has no icon, only its colour band', () => {
    const { container } = inList(compta);
    expect(container.querySelector('li > :not(button) svg')).toBeNull();
  });

  it('has a menu named after the board, outside its link', () => {
    inList(compta, 'en');
    const button = screen.getByRole('button', {
      name: 'Actions for board Comptabilité 2026',
    });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.closest('a')).toBeNull();
  });

  it('offers to edit or delete the board', () => {
    inList(compta);
    openMenu();
    const items = screen
      .getAllByRole('menuitem')
      .map((item) => item.textContent);
    expect(items).toEqual(['Modifier…', 'Supprimer']);
  });

  it('asks the page to edit the board, giving the menu button', () => {
    onEdit.mockReset();
    inList(compta);
    const button = openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Modifier…' }));
    expect(onEdit).toHaveBeenCalledWith(compta, button);
  });

  it('asks the page to delete the board, giving the menu button', () => {
    onDelete.mockReset();
    inList(compta);
    const button = openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    expect(onDelete).toHaveBeenCalledWith(compta, button);
  });

  it('takes its colour from the board', () => {
    // Its id would give hue 7 (pink): the stored colour wins.
    const { container } = inList({ ...compta, color: 'BLUE' });
    const tile = container.querySelector('li');
    expect(tile?.style.getPropertyValue('--board-color')).toBe(
      'var(--board-5)',
    );
  });

  it('keeps a long word inside the tile', () => {
    inList({ ...compta, title: 'a'.repeat(100) });
    const link = screen.getByRole('link', { name: 'a'.repeat(100) });
    expect(link.className).toContain('wrap-anywhere');
  });

  it('keeps a long word of the description inside the tile', () => {
    inList({ ...compta, description: 'b'.repeat(280) });
    expect(screen.getByText('b'.repeat(280)).className).toContain(
      'wrap-anywhere',
    );
  });
});
