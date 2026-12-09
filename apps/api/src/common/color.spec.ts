import { COLORS, nextColor } from '@kanbase/shared';

describe('palette', () => {
  it('lists the 8 colours in the palette order', () => {
    expect(COLORS).toEqual([
      'TURQUOISE',
      'RED',
      'ORANGE',
      'VIOLET',
      'BLUE',
      'GREEN',
      'PINK',
      'GRAY',
    ]);
  });

  it('gives the next colour, back to turquoise after gray', () => {
    expect(nextColor('TURQUOISE')).toBe('RED');
    expect(nextColor('PINK')).toBe('GRAY');
    expect(nextColor('GRAY')).toBe('TURQUOISE');
  });
});
