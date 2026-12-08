'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  DARK_QUERY,
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type Theme,
  type ThemePreference,
} from './theme';

/** Fired on window when this tab changes the preference. */
const CHANGE_EVENT = 'kanbase-theme-change';

/** A choice made in this page that localStorage could not save. */
let unsavedPreference: ThemePreference | null = null;

function readPreference(): ThemePreference {
  if (unsavedPreference) return unsavedPreference;
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

function systemQuery(): MediaQueryList | null {
  try {
    return matchMedia(DARK_QUERY);
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  return systemQuery()?.matches ?? false;
}

/** Puts the resolved theme on <html>, where the design system reads it. */
function applyTheme(): void {
  document.documentElement.dataset.theme = resolveTheme(
    readPreference(),
    systemPrefersDark(),
  );
}

function subscribe(onChange: () => void): () => void {
  const query = systemQuery();
  const onSystemChange = () => {
    applyTheme();
    onChange();
  };
  query?.addEventListener('change', onSystemChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    query?.removeEventListener('change', onSystemChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * The theme preference (light, dark or follow the system) and the theme it
 * resolves to. The inline theme script sets <html data-theme> before the
 * first paint; this hook only changes it when the preference or the system
 * theme changes, so it never overrides it on mount.
 */
export function useTheme(): {
  preference: ThemePreference;
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
} {
  const preference = useSyncExternalStore(
    subscribe,
    readPreference,
    () => 'system' as const,
  );
  const systemDark = useSyncExternalStore(
    subscribe,
    systemPrefersDark,
    () => false,
  );

  // Another tab changed the preference: follow it here too.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) applyTheme();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
      unsavedPreference = null;
    } catch {
      // Storage unavailable or full: the choice lasts until the page is reloaded.
      unsavedPreference = next;
    }
    applyTheme();
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return {
    preference,
    theme: resolveTheme(preference, systemDark),
    setPreference,
  };
}
