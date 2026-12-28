import { COLORS, type Color } from '@kanbase/shared';

/** A design system hue: tokens list-N (vivid) and board-N (dark). */
export type Hue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** The hue of a palette color: COLORS[N - 1] is hue N. */
export function colorHue(color: Color): Hue {
  return (COLORS.indexOf(color) + 1) as Hue;
}

/** A person's hue, the same everywhere and for everyone: drawn from their id. */
export function personHue(id: string): Hue {
  return ((parseInt(id.slice(-1), 16) % 8) + 1) as Hue;
}
