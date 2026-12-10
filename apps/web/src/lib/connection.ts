type Listener = (reachable: boolean) => void;

let reachable = true;
const listeners = new Set<Listener>();

/**
 * Whether Kanbase answers, as the last request found out: `apiFetch()`
 * marks it unreachable when a request gets no answer (no network, Wi-Fi
 * without internet, server down) and reachable on any answer. The browser's
 * own online state misses these cases (a phone on mobile data is « online »
 * while the server it was using is out of reach).
 */
export const connection = {
  isReachable: () => reachable,
  set(value: boolean) {
    if (value === reachable) return;
    reachable = value;
    for (const listener of listeners) listener(value);
  },
  /** Called on each change; returns the unsubscribe function. */
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
