import { useCallback } from 'react';

type Box = { x: number; y: number; width: number };
type Layout = { columns: number; tiles: Box[] };

/** The number of columns in a computed `grid-template-columns`. */
export function trackCount(template: string): number {
  return template === 'none' ? 0 : template.trim().split(/\s+/).length;
}

/**
 * When a grid's column count changed between two layouts of the same
 * tiles, how far each tile is from where it was, and the width it had (to
 * glide it back from there); `null` when the tiles only stretched, or came
 * or went.
 */
export function gridGlides(before: Layout, after: Layout): Box[] | null {
  if (after.tiles.length === 0 || before.tiles.length !== after.tiles.length)
    return null;
  if (before.columns === after.columns) return null;
  return after.tiles.map((tile, index) => {
    const was = before.tiles[index]!;
    return { x: was.x - tile.x, y: was.y - tile.y, width: was.width };
  });
}

const GLIDE = { duration: 200, easing: 'ease-out' };

/** The grid's columns and each tile's layout box (a glide does not move it). */
const layoutOf = (grid: HTMLElement, tiles: Element[]): Layout => ({
  columns: trackCount(getComputedStyle(grid).gridTemplateColumns),
  tiles: tiles.map((tile) =>
    tile instanceof HTMLElement
      ? { x: tile.offsetLeft, y: tile.offsetTop, width: tile.offsetWidth }
      : { x: 0, y: 0, width: 0 },
  ),
});

/**
 * For a grid whose column count follows its width (auto-fill): as the
 * width changes (the sidebar sliding, a window resized) and a column comes
 * or goes, the tiles glide to their new place and width instead of
 * jumping there; at once under
 * `prefers-reduced-motion`. The grid must be their offset parent
 * (`relative`).
 */
export function useGridGlide() {
  return useCallback((grid: HTMLElement | null) => {
    if (!grid) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tiles = [...grid.children];
    let before = layoutOf(grid, tiles);
    const observer = new ResizeObserver(() => {
      const now = [...grid.children];
      const after = layoutOf(grid, now);
      const same =
        now.length === tiles.length &&
        now.every((tile, index) => tile === tiles[index]);
      const glides = same ? gridGlides(before, after) : null;
      if (glides && !reduced.matches)
        now.forEach((tile, index) => {
          const { x, y, width } = glides[index]!;
          tile.animate(
            [
              { translate: `${x}px ${y}px`, width: `${width}px` },
              { translate: '0 0', width: `${after.tiles[index]!.width}px` },
            ],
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
