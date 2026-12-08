import type { BoardIcon } from '@kanbase/shared';
import { BOARD_ICON_GROUPS } from './board-icon';

/** The icons in picker order: the default icon, then each group. */
export const ORDER: readonly BoardIcon[] = BOARD_ICON_GROUPS.flatMap(
  (group) => group.icons,
);

const ICON = 36;
const GAP = 4;
/** The panel's padding (8 px) and border (1 px), on both sides. */
const FRAME = 18;
const MAX_COLUMNS = 8;

/** Icons per row in a panel this wide (px): 8 at its full 336 px, fewer when the screen is narrower. */
export function columnsFor(panelWidth: number): number {
  const fit = Math.floor((panelWidth - FRAME + GAP) / (ICON + GAP));
  return Math.min(MAX_COLUMNS, Math.max(1, fit));
}

/** The rows on screen, as indexes in ORDER: each group starts a row and wraps every `columns` icons. */
function rows(columns: number): number[][] {
  const result: number[][] = [];
  let index = 0;
  for (const { icons } of BOARD_ICON_GROUPS) {
    for (let start = 0; start < icons.length; start += columns) {
      const count = Math.min(columns, icons.length - start);
      result.push(Array.from({ length: count }, (_, i) => index + start + i));
    }
    index += icons.length;
  }
  return result;
}

/**
 * The icon an arrow key moves to: left and right follow the order, up and
 * down go to the same column of the row above or below (or its last icon,
 * on a shorter row). Home and End go to the ends.
 */
export function next(index: number, key: string, columns: number): number {
  const last = ORDER.length - 1;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'ArrowRight':
      return Math.min(last, index + 1);
    case 'ArrowLeft':
      return Math.max(0, index - 1);
    case 'ArrowDown':
    case 'ArrowUp': {
      const grid = rows(columns);
      const row = grid.findIndex((cells) => cells.includes(index));
      const target = grid[row + (key === 'ArrowDown' ? 1 : -1)];
      if (!target) return index;
      const column = grid[row].indexOf(index);
      return target[Math.min(column, target.length - 1)];
    }
    default:
      return index;
  }
}
