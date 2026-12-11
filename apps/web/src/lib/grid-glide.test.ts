import { describe, expect, it } from 'vitest';
import { gridGlides } from './grid-glide';

// Tiles 100 wide and 50 high, 10 apart.
const at = (column: number, row: number, width = 100) => ({
  x: column * (width + 10),
  y: row * 60,
});

describe('gridGlides', () => {
  it('moves each tile back to where it was when the columns change', () => {
    const three = [at(0, 0), at(1, 0), at(2, 0), at(0, 1)];
    const four = [at(0, 0, 80), at(1, 0, 80), at(2, 0, 80), at(3, 0, 80)];
    expect(gridGlides(three, four)).toEqual([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 40, y: 0 },
      { x: -270, y: 60 },
    ]);
  });

  it('leaves tiles that only stretch in their columns alone', () => {
    const narrow = [at(0, 0, 100), at(1, 0, 100), at(0, 1, 100)];
    const wide = [at(0, 0, 120), at(1, 0, 120), at(0, 1, 120)];
    expect(gridGlides(narrow, wide)).toBeNull();
  });

  it('leaves alone a grid whose tiles came or went', () => {
    expect(gridGlides([at(0, 0), at(1, 0)], [at(0, 0)])).toBeNull();
  });

  it('leaves alone a grid without tiles, or a first layout', () => {
    expect(gridGlides([], [])).toBeNull();
  });
});
