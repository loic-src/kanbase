import type { Color } from '@kanbase/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ColorSwatches } from './color-swatches';

const names: Record<Color, string> = {
  TURQUOISE: 'Turquoise',
  RED: 'Red',
  ORANGE: 'Orange',
  VIOLET: 'Violet',
  BLUE: 'Blue',
  GREEN: 'Green',
  PINK: 'Pink',
  GRAY: 'Gray',
};

function Picker({ initial }: { initial: Color }) {
  const [value, setValue] = useState(initial);
  return (
    <ColorSwatches
      label="Color"
      value={value}
      onChange={setValue}
      names={names}
    />
  );
}

const swatch = (name: string) =>
  screen.getByRole<HTMLInputElement>('radio', { name });

describe('ColorSwatches', () => {
  it('is a group of 8 radios named by their color, the chosen one checked', () => {
    render(<Picker initial="BLUE" />);
    expect(screen.getByRole('group', { name: 'Color' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(swatch('Blue').checked).toBe(true);
    expect(swatch('Green').checked).toBe(false);
  });

  it('checks a color on click', () => {
    render(<Picker initial="BLUE" />);
    fireEvent.click(swatch('Pink'));
    expect(swatch('Pink').checked).toBe(true);
    expect(swatch('Blue').checked).toBe(false);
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
    swatch('Gray').focus();
    fireEvent.keyDown(swatch('Gray'), { key: 'ArrowRight' });
    expect(swatch('Turquoise').checked).toBe(true);
    expect(document.activeElement).toBe(swatch('Turquoise'));
    fireEvent.keyDown(swatch('Turquoise'), { key: 'ArrowUp' });
    expect(swatch('Gray').checked).toBe(true);
    fireEvent.keyDown(swatch('Gray'), { key: 'ArrowLeft' });
    expect(swatch('Pink').checked).toBe(true);
    fireEvent.keyDown(swatch('Pink'), { key: 'ArrowDown' });
    expect(swatch('Gray').checked).toBe(true);
  });
});
