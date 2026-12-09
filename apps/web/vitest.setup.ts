import { cleanup } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach } from 'vitest';

// Node 25+ has its own localStorage global, which hides jsdom's (and is
// undefined without --localstorage-file): put jsdom's storages back.
const { window: dom } = (globalThis as unknown as { jsdom: { window: Window } })
  .jsdom;
for (const name of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(globalThis, name, {
    value: dom[name],
    configurable: true,
  });
}

afterEach(() => {
  // Sonner keeps its toasts in a global store.
  toast.dismiss();
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
