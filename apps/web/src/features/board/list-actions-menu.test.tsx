import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { ListActionsMenu } from './list-actions-menu';

function setup(
  props: {
    first?: boolean;
    last?: boolean;
    moving?: boolean;
  } = {},
) {
  const handlers = {
    onRename: vi.fn(),
    onMove: vi.fn(),
    onDelete: vi.fn(),
    onColor: vi.fn(),
    onDone: vi.fn(),
  };
  renderIntl(
    <ListActionsMenu
      title="In progress"
      color="RED"
      done={false}
      index={1}
      first={props.first ?? false}
      last={props.last ?? false}
      moving={props.moving ?? false}
      {...handlers}
    />,
  );
  const button = screen.getByRole('button', {
    name: 'Actions for list In progress',
  });
  fireEvent.keyDown(button, { key: 'Enter' });
  return { button, ...handlers };
}

const item = (name: string | RegExp) => screen.getByRole('menuitem', { name });
const disabled = (name: string | RegExp) =>
  item(name).getAttribute('aria-disabled');

describe('ListActionsMenu', () => {
  it('offers rename, color, status, move left or right, delete', () => {
    setup();
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Rename…',
      'ColorRed',
      'StatusNot done',
      'Move left',
      'Move right',
      'Delete list',
    ]);
    expect(disabled('Move left')).toBeNull();
    expect(disabled('Move right')).toBeNull();
  });

  it('cannot move the first list left, nor the last right', () => {
    setup({ first: true });
    expect(disabled('Move left')).toBe('true');
    expect(disabled('Move right')).toBeNull();
  });

  it('cannot move the last list right', () => {
    setup({ last: true });
    expect(disabled('Move right')).toBe('true');
  });

  it('cannot move while a move is on its way', () => {
    setup({ moving: true });
    expect(disabled('Move left')).toBe('true');
    expect(disabled('Move right')).toBe('true');
  });

  it('asks to rename or delete, giving the menu button', () => {
    const { button, onRename } = setup();
    fireEvent.click(item('Rename…'));
    expect(onRename).toHaveBeenCalledWith(button);
  });

  it('moves without closing the menu', () => {
    const { onMove } = setup();
    fireEvent.click(item('Move right'));
    expect(onMove).toHaveBeenCalledWith(1);
    fireEvent.click(item('Move left'));
    expect(onMove).toHaveBeenCalledWith(-1);
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('asks to delete, giving the menu button', () => {
    const { button, onDelete } = setup();
    fireEvent.click(item('Delete list'));
    expect(onDelete).toHaveBeenCalledWith(button);
  });

  describe('color', () => {
    const line = () => item(/^Color/);
    const openColors = () => fireEvent.click(line());
    const color = (name: string) => screen.getByRole('menuitemradio', { name });

    it('shows the current color on its line', () => {
      setup();
      expect(line().textContent).toBe('ColorRed');
    });

    it('opens its own step: back, then the 8 colors, the current one checked and focused', () => {
      setup();
      openColors();
      expect(item('Back')).toBeTruthy();
      const colors = screen.getAllByRole('menuitemradio');
      expect(colors.map((c) => c.textContent)).toEqual([
        'Turquoise',
        'Red',
        'Orange',
        'Violet',
        'Blue',
        'Green',
        'Pink',
        'Gray',
      ]);
      expect(color('Red').getAttribute('aria-checked')).toBe('true');
      expect(document.activeElement).toBe(color('Red'));
    });

    it('comes back to the main step, on Color', () => {
      setup();
      openColors();
      fireEvent.click(item('Back'));
      expect(document.activeElement).toBe(line());
    });

    it('chooses a color and stays open, back on the main step', () => {
      const { onColor } = setup();
      openColors();
      fireEvent.click(color('Blue'));
      expect(onColor).toHaveBeenCalledWith('BLUE');
      expect(line()).toBeTruthy();
    });
  });
  describe('status', () => {
    const line = () => item(/^Status/);
    const status = (name: string) =>
      screen.getByRole('menuitemradio', { name });

    it('opens its own step: back, then the two choices, the current one checked and focused', () => {
      setup();
      fireEvent.click(line());
      expect(
        screen.getAllByRole('menuitemradio').map((c) => c.textContent),
      ).toEqual(['Not done', 'Done']);
      expect(status('Not done').getAttribute('aria-checked')).toBe('true');
      expect(document.activeElement).toBe(status('Not done'));
      fireEvent.click(item('Back'));
      expect(document.activeElement).toBe(line());
    });

    it('chooses a status and stays open, back on the main step', () => {
      const { onDone } = setup();
      fireEvent.click(line());
      fireEvent.click(status('Done'));
      expect(onDone).toHaveBeenCalledWith(true);
      expect(document.activeElement).toBe(line());
    });
  });
});
