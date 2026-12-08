/** A full page load: drops everything kept in memory (cache, state). */
export function hardNavigate(url: string): void {
  window.location.assign(url);
}
