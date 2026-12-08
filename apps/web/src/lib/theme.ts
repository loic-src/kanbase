export type ThemePreference = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'kanbase-theme';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

const PREFERENCES: readonly string[] = ['light', 'dark', 'system'];

/** A missing or unknown stored value means "follow the system". */
export function parseThemePreference(raw: string | null): ThemePreference {
  return raw !== null && PREFERENCES.includes(raw)
    ? (raw as ThemePreference)
    : 'system';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): Theme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

/**
 * Inline script run in <head> before the first paint, so the page never
 * flashes the wrong theme. Self-contained: it cannot use the functions above.
 * If storage is unavailable it follows the system; if that fails too, light.
 */
export function themeInitScript(): string {
  return `(function () {
  var stored = null;
  try { stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch (e) {}
  var theme = stored === 'light' || stored === 'dark' ? stored : null;
  if (!theme) {
    try { theme = matchMedia(${JSON.stringify(DARK_QUERY)}).matches ? 'dark' : 'light'; }
    catch (e) { theme = 'light'; }
  }
  document.documentElement.dataset.theme = theme;
})();`;
}
