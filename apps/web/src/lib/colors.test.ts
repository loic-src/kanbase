import { describe, expect, it } from 'vitest';
import { colorHue } from './colors';

describe('colorHue', () => {
  it('gives the design system hue of a colour, 1 to 8', () => {
    expect(colorHue('TURQUOISE')).toBe(1);
    expect(colorHue('BLUE')).toBe(5);
    expect(colorHue('GRAY')).toBe(8);
  });
});
