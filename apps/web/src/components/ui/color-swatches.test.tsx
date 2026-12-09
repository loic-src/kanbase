import type { Color } from '@kanbase/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ColorSwatches } from './color-swatches';

const names: Record<Color, string> = {
  TURQUOISE: 'Turquoise',
  RED: 'Rouge',
  ORANGE: 'Orange',
  VIOLET: 'Violet',
  BLUE: 'Bleu',
  GREEN: 'Vert',
  PINK: 'Rose',
  GRAY: 'Gris',
};

function Picker({ initial }: { initial: Color }) {
  const [value, setValue] = useState(initial);
  return (
    <ColorSwatches
      label="Couleur"
      value={value}
      onChange={setValue}
      names={names}
    />
  );
}

const swatch = (name: string) =>
  screen.getByRole<HTMLInputElement>('radio', { name });

describe('ColorSwatches', () => {
  it('is a group of 8 radios named by their colour, the chosen one checked', () => {
    render(<Picker initial="BLUE" />);
    expect(screen.getByRole('group', { name: 'Couleur' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(swatch('Bleu').checked).toBe(true);
    expect(swatch('Vert').checked).toBe(false);
  });

  it('checks a colour on click', () => {
    render(<Picker initial="BLUE" />);
    fireEvent.click(swatch('Rose'));
    expect(swatch('Rose').checked).toBe(true);
    expect(swatch('Bleu').checked).toBe(false);
  });

  it('is one tab stop: the radios share one name', () => {
    render(<Picker initial="BLUE" />);
    const names = screen
      .getAllByRole<HTMLInputElement>('radio')
      .map((radio) => radio.name);
    expect(new Set(names).size).toBe(1);
    expect(names[0]).not.toBe('');
  });

  it('moves the choice and the focus with the arrows, round the ends', () => {
    render(<Picker initial="GRAY" />);
    swatch('Gris').focus();
    fireEvent.keyDown(swatch('Gris'), { key: 'ArrowRight' });
    expect(swatch('Turquoise').checked).toBe(true);
    expect(document.activeElement).toBe(swatch('Turquoise'));
    fireEvent.keyDown(swatch('Turquoise'), { key: 'ArrowUp' });
    expect(swatch('Gris').checked).toBe(true);
    fireEvent.keyDown(swatch('Gris'), { key: 'ArrowLeft' });
    expect(swatch('Rose').checked).toBe(true);
    fireEvent.keyDown(swatch('Rose'), { key: 'ArrowDown' });
    expect(swatch('Gris').checked).toBe(true);
  });
});
