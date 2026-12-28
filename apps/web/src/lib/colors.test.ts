import { describe, expect, it } from 'vitest';
import { colorHue, personHue } from './colors';

describe('colorHue', () => {
  it('gives the design system hue of a color, 1 to 8', () => {
    expect(colorHue('TURQUOISE')).toBe(1);
    expect(colorHue('BLUE')).toBe(5);
    expect(colorHue('GRAY')).toBe(8);
  });
});

describe('personHue', () => {
  it('stays within the eight hues, for every end of an id', () => {
    const hues = '0123456789abcdef'
      .split('')
      .map((end) => personHue(`3f-${end}`));
    expect(hues).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
