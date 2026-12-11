import { describe, expect, it } from 'vitest';
import { gridGlides, trackCount } from './grid-glide';

// Tiles 50 high, 10 apart, in `columns` columns of `width`.
const layout = (columns: number, count: number, width: number) => ({
  columns,
  tiles: Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (width + 10),
    y: Math.floor(index / columns) * 60,
    width,
  })),
});

describe('gridGlides', () => {
  it('takes each tile back to its place and width when the columns change', () => {
    expect(gridGlides(layout(3, 4, 100), layout(4, 4, 80))).toEqual([
      { x: 0, y: 0, width: 100 },
      { x: 20, y: 0, width: 100 },
      { x: 40, y: 0, width: 100 },
      { x: -270, y: 60, width: 100 },
    ]);
  });

  it('does so even when every tile stays in the first row', () => {
    expect(gridGlides(layout(4, 2, 100), layout(5, 2, 80))).toEqual([
      { x: 0, y: 0, width: 100 },
      { x: 20, y: 0, width: 100 },
    ]);
  });

  it('leaves tiles that only stretch in their columns alone', () => {
    expect(gridGlides(layout(2, 3, 100), layout(2, 3, 120))).toBeNull();
  });

  it('leaves alone a grid whose tiles came or went', () => {
    expect(gridGlides(layout(2, 2, 100), layout(3, 1, 80))).toBeNull();
  });

  it('leaves alone a grid without tiles', () => {
    expect(gridGlides(layout(2, 0, 100), layout(3, 0, 80))).toBeNull();
  });
});

describe('trackCount', () => {
  it('counts the columns of a computed grid template', () => {
    expect(trackCount('256px 256px 256px')).toBe(3);
    expect(trackCount('290.5px 290.5px')).toBe(2);
    expect(trackCount('none')).toBe(0);
  });
});
