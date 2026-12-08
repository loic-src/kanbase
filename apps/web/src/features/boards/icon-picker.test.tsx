import type { BoardIcon } from '@kanbase/shared';
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { IconPicker } from './icon-picker';

function Picker({ onChange }: { onChange?: (icon: BoardIcon) => void }) {
  const [icon, setIcon] = useState<BoardIcon>('board');
  return (
    <IconPicker
      value={icon}
      onChange={(next) => {
        setIcon(next);
        onChange?.(next);
      }}
    />
  );
}

const trigger = (name = "Icône : Tableau. Changer l'icône") =>
  screen.getByRole('button', { name });

describe('IconPicker', () => {
  it('names the current icon on its button', () => {
    renderIntl(<Picker />);
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('offers the 41 icons, the current one checked', () => {
    renderIntl(<Picker />);
    fireEvent.click(trigger());
    const options = screen.getAllByRole('radio');
    expect(options).toHaveLength(41);
    expect(
      screen
        .getByRole('radio', { name: 'Tableau' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.getByRole('radiogroup', { name: 'Travail' })).toBeTruthy();
  });

  it('chooses an icon and closes', () => {
    const onChange = vi.fn();
    renderIntl(<Picker onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole('radio', { name: 'Facture' }));
    expect(onChange).toHaveBeenCalledWith('receipt');
    expect(screen.queryByRole('radio')).toBeNull();
    expect(trigger("Icône : Facture. Changer l'icône")).toBeTruthy();
  });

  it('chooses with the arrow keys, staying open', () => {
    const onChange = vi.fn();
    renderIntl(<Picker onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Tableau' }), {
      key: 'ArrowRight',
    });
    expect(onChange).toHaveBeenCalledWith('briefcase');
    const briefcase = screen.getByRole('radio', { name: 'Mallette' });
    expect(briefcase.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(briefcase);
  });

  it('goes to the first and last icons with Home and End', () => {
    renderIntl(<Picker />);
    fireEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Tableau' }), {
      key: 'End',
    });
    const radios = screen.getAllByRole('radio');
    expect(document.activeElement).toBe(radios.at(-1));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(
      screen.getByRole('radio', { name: 'Tableau' }),
    );
  });

  it('moves through the icons with the arrow keys', () => {
    renderIntl(<Picker />);
    fireEvent.click(trigger());
    const board = screen.getByRole('radio', { name: 'Tableau' });
    board.focus();
    fireEvent.keyDown(board, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(
      screen.getByRole('radio', { name: 'Mallette' }),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(
      screen.getByRole('radio', { name: 'Photo' }),
    );
  });

  it('closes on Escape without changing the icon', () => {
    const onChange = vi.fn();
    renderIntl(<Picker onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Facture' }), {
      key: 'Escape',
    });
    expect(screen.queryByRole('radio')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
