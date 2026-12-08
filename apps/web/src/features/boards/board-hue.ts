import type { Board } from '@kanbase/shared';

export type BoardHue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * The board's colour, one of the design system's 8 (tokens board-1 to
 * board-8): sum of the id's character codes, modulo 8. Never chosen, never
 * stored: the id gives it, so it never changes.
 */
export function boardHue(id: string): BoardHue {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return ((sum % 8) + 1) as BoardHue;
}

/** Newest first (the API lists the oldest first). */
export function newestFirst(boards: readonly Board[]): Board[] {
  return [...boards].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
