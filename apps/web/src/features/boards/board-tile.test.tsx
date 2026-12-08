import type { Board } from '@kanbase/shared';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { boardHue } from './board-hue';
import { BoardTile } from './board-tile';

const compta: Board = {
  id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90',
  title: 'Comptabilité 2026',
  description: 'Factures et notes de frais.',
  icon: 'receipt',
  createdAt: '2026-11-12T10:00:00.000Z',
};

const inList = (board: Board, locale: 'fr' | 'en' = 'fr') =>
  renderIntl(
    <ul>
      <BoardTile board={board} />
    </ul>,
    locale,
  );

describe('BoardTile', () => {
  it('links to the board by its title', () => {
    inList(compta);
    const link = screen.getByRole('link', { name: 'Comptabilité 2026' });
    expect(link.getAttribute('href')).toBe(`/boards/${compta.id}`);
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

  it('has no icon, only its colour band', () => {
    const { container } = inList(compta);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('takes its colour from the board id', () => {
    const { container } = inList(compta);
    const tile = container.querySelector('li');
    expect(tile?.style.getPropertyValue('--board-color')).toBe(
      `var(--board-${boardHue(compta.id)})`,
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
