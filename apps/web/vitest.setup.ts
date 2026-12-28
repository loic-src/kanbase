import { cleanup } from '@testing-library/react';
import { toast } from 'sonner';
import { afterAll, afterEach } from 'vitest';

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

// A toast that closes is removed 200 ms later by a timer Sonner never clears,
// even unmounted: let it fire before jsdom goes ("window is not defined").
afterAll(async () => {
  if (toast.getHistory().length > 0)
    await new Promise((resolve) => setTimeout(resolve, 250));
});

// jsdom lays nothing out: ranges have no boxes, which ProseMirror (Tiptap)
// measures to scroll the selection into view.
const emptyRects = () =>
  Object.assign([], { item: () => null }) as unknown as DOMRectList;
Range.prototype.getClientRects = emptyRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();

// Nor does it resize anything: a ResizeObserver that never fires (the
// grid of "My boards" watches its width to glide its tiles).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
