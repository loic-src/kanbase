import { useCallback } from 'react';

type Point = { x: number; y: number };

/** How many tiles share the first row. */
const columns = (tiles: Point[]) =>
  tiles.filter((tile) => tile.y === tiles[0]!.y).length;

/**
 * When a grid's column count changed between two layouts of the same
 * tiles, how far each tile is from where it was (to glide it back from
 * there); `null` when the tiles only stretched, or came or went.
 */
export function gridGlides(before: Point[], after: Point[]): Point[] | null {
  if (after.length === 0 || before.length !== after.length) return null;
  if (columns(before) === columns(after)) return null;
  return after.map((tile, index) => ({
    x: before[index]!.x - tile.x,
    y: before[index]!.y - tile.y,
  }));
}

const GLIDE = { duration: 200, easing: 'ease-out' };

/** Each tile's place in the grid (its layout box: a glide does not move it). */
const places = (tiles: Element[]) =>
  tiles.map((tile) =>
    tile instanceof HTMLElement
      ? { x: tile.offsetLeft, y: tile.offsetTop }
      : { x: 0, y: 0 },
  );

/**
 * For a grid whose column count follows its width (auto-fill): as the
 * width changes (the sidebar sliding, a window resized), tiles that change
 * row glide to their new place instead of jumping there; at once under
 * `prefers-reduced-motion`. The grid must be their offset parent
 * (`relative`).
 */
export function useGridGlide() {
  return useCallback((grid: HTMLElement | null) => {
    if (!grid) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tiles = [...grid.children];
    let before = places(tiles);
    const observer = new ResizeObserver(() => {
      const now = [...grid.children];
      const after = places(now);
      const same =
        now.length === tiles.length &&
        now.every((tile, index) => tile === tiles[index]);
      const glides = same ? gridGlides(before, after) : null;
      if (glides && !reduced.matches)
        now.forEach((tile, index) => {
          const { x, y } = glides[index]!;
          if (x !== 0 || y !== 0)
            tile.animate(
              [{ translate: `${x}px ${y}px` }, { translate: '0 0' }],
              GLIDE,
            );
        });
      tiles = now;
      before = after;
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);
}
