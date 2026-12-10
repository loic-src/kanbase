'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Fired on window when this tab changes a stored choice (detail: its key). */
const CHANGE_EVENT = 'kanbase-stored-choice-change';

/** Choices made in this page that localStorage could not save, by key. */
const unsaved = new Map<string, string>();

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * A choice kept in the browser under `key` (the fallback until one is
 * made, on the server, or when the stored value is unknown). Every user of
 * the key follows a change, in this tab and the others.
 */
export function useStoredChoice<T extends string>(
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T,
): [T, (next: T) => void] {
  const read = useCallback((): T => {
    const kept = unsaved.get(key);
    if (isValid(kept)) return kept;
    try {
      const saved = localStorage.getItem(key);
      return isValid(saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  }, [key, isValid, fallback]);

  const choice = useSyncExternalStore(subscribe, read, () => fallback);

  const setChoice = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, next);
        unsaved.delete(key);
      } catch {
        // Storage unavailable or full: the choice lasts until the page is reloaded.
        unsaved.set(key, next);
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key],
  );
  return [choice, setChoice];
}
