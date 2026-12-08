import { vi } from 'vitest';

type Listener = (event: { matches: boolean }) => void;

/**
 * jsdom has no matchMedia: replaces it with a stub whose `matches` is the
 * given value. Returns `change(matches)`, which simulates the system
 * switching theme and notifies the `change` listeners.
 */
export function stubMatchMedia(matches: boolean): (matches: boolean) => void {
  const listeners = new Set<Listener>();
  const query = {
    matches,
    media: '(prefers-color-scheme: dark)',
    addEventListener: vi.fn((_type: 'change', listener: Listener) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: 'change', listener: Listener) => {
      listeners.delete(listener);
    }),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  );
  return (next: boolean) => {
    query.matches = next;
    for (const listener of listeners) listener({ matches: next });
  };
}
