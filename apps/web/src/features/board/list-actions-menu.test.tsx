import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { ListActionsMenu } from './list-actions-menu';

function setup(
  props: { first?: boolean; last?: boolean; moving?: boolean } = {},
) {
  const handlers = { onRename: vi.fn(), onMove: vi.fn(), onDelete: vi.fn() };
  renderIntl(
    <ListActionsMenu
      title="En cours"
      first={props.first ?? false}
      last={props.last ?? false}
      moving={props.moving ?? false}
      {...handlers}
    />,
  );
  const button = screen.getByRole('button', {
    name: 'Actions de la liste En cours',
  });
  fireEvent.keyDown(button, { key: 'Enter' });
  return { button, ...handlers };
}

const item = (name: string) => screen.getByRole('menuitem', { name });
const disabled = (name: string) => item(name).getAttribute('aria-disabled');

describe('ListActionsMenu', () => {
  it('offers rename, move left or right, delete', () => {
    setup();
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Renommer…',
      'Déplacer vers la gauche',
      'Déplacer vers la droite',
      'Supprimer la liste',
    ]);
    expect(disabled('Déplacer vers la gauche')).toBeNull();
    expect(disabled('Déplacer vers la droite')).toBeNull();
  });

  it('cannot move the first list left, nor the last right', () => {
    setup({ first: true });
    expect(disabled('Déplacer vers la gauche')).toBe('true');
    expect(disabled('Déplacer vers la droite')).toBeNull();
  });

  it('cannot move the last list right', () => {
    setup({ last: true });
    expect(disabled('Déplacer vers la droite')).toBe('true');
  });

  it('cannot move while a move is on its way', () => {
    setup({ moving: true });
    expect(disabled('Déplacer vers la gauche')).toBe('true');
    expect(disabled('Déplacer vers la droite')).toBe('true');
  });

  it('asks to rename or delete, giving the menu button', () => {
    const { button, onRename } = setup();
    fireEvent.click(item('Renommer…'));
    expect(onRename).toHaveBeenCalledWith(button);
  });

  it('moves without closing the menu', () => {
    const { onMove } = setup();
    fireEvent.click(item('Déplacer vers la droite'));
    expect(onMove).toHaveBeenCalledWith(1);
    fireEvent.click(item('Déplacer vers la gauche'));
    expect(onMove).toHaveBeenCalledWith(-1);
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('asks to delete, giving the menu button', () => {
    const { button, onDelete } = setup();
    fireEvent.click(item('Supprimer la liste'));
    expect(onDelete).toHaveBeenCalledWith(button);
  });
});
