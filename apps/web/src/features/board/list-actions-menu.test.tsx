import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { ListActionsMenu } from './list-actions-menu';

function setup(
  props: {
    first?: boolean;
    last?: boolean;
    moving?: boolean;
    recolouring?: boolean;
  } = {},
) {
  const handlers = {
    onRename: vi.fn(),
    onMove: vi.fn(),
    onDelete: vi.fn(),
    onColor: vi.fn(),
  };
  renderIntl(
    <ListActionsMenu
      title="En cours"
      color="RED"
      index={1}
      first={props.first ?? false}
      last={props.last ?? false}
      moving={props.moving ?? false}
      recolouring={props.recolouring ?? false}
      {...handlers}
    />,
  );
  const button = screen.getByRole('button', {
    name: 'Actions de la liste En cours',
  });
  fireEvent.keyDown(button, { key: 'Enter' });
  return { button, ...handlers };
}

const item = (name: string | RegExp) => screen.getByRole('menuitem', { name });
const disabled = (name: string | RegExp) =>
  item(name).getAttribute('aria-disabled');

describe('ListActionsMenu', () => {
  it('offers rename, colour, move left or right, delete', () => {
    setup();
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Renommer…',
      'CouleurRouge',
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

  describe('colour', () => {
    const line = () => item(/^Couleur/);
    const openColours = () => fireEvent.click(line());
    const colour = (name: string) =>
      screen.getByRole('menuitemradio', { name });

    it('shows the current colour on its line', () => {
      setup();
      expect(line().textContent).toBe('CouleurRouge');
    });

    it('opens its own step: back, then the 8 colours, the current one checked and focused', () => {
      setup();
      openColours();
      expect(item('Retour')).toBeTruthy();
      const colours = screen.getAllByRole('menuitemradio');
      expect(colours.map((c) => c.textContent)).toEqual([
        'Turquoise',
        'Rouge',
        'Orange',
        'Violet',
        'Bleu',
        'Vert',
        'Rose',
        'Gris',
      ]);
      expect(colour('Rouge').getAttribute('aria-checked')).toBe('true');
      expect(document.activeElement).toBe(colour('Rouge'));
    });

    it('comes back to the main step, on Couleur', () => {
      setup();
      openColours();
      fireEvent.click(item('Retour'));
      expect(document.activeElement).toBe(line());
    });

    it('chooses a colour and stays open, back on the main step', () => {
      const { onColor } = setup();
      openColours();
      fireEvent.click(colour('Bleu'));
      expect(onColor).toHaveBeenCalledWith('BLUE');
      expect(line()).toBeTruthy();
    });

    it('greys the colours while one is on its way, the focus on Retour', () => {
      setup({ recolouring: true });
      openColours();
      expect(colour('Bleu').getAttribute('aria-disabled')).toBe('true');
      expect(document.activeElement).toBe(item('Retour'));
    });
  });
});
