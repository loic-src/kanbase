/**
 * Whether things may slide into place (no `prefers-reduced-motion`):
 * dnd-kit's transitions are inline styles, out of CSS media queries' reach.
 */
export function motion(): boolean {
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
