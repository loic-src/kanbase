import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');

const tokens = read('./ds/kanbase-tokens.css');
const globals = read('../app/globals.css');

/** The body of the first `selector { ... }` block in `css`. */
function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf('}', start));
}

const value = (css: string, name: string) =>
  new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();

describe('Tailwind theme', () => {
  it('maps every DS radius to the same Tailwind radius', () => {
    const theme = block(globals, '@theme');
    for (const size of ['sm', 'md', 'lg']) {
      const ds = value(tokens, `radius-${size}`);
      expect(ds).toMatch(/^\d+px$/);
      expect(value(theme, `radius-${size}`), `radius-${size}`).toBe(ds);
    }
  });

  it('exposes every DS colour token as a Tailwind colour', () => {
    const names = [
      ...block(tokens, '[data-theme="dark"]').matchAll(/--([\w-]+):/g),
    ].map((match) => match[1]);
    expect(names.length).toBeGreaterThan(10);
    const inline = block(globals, '@theme inline');
    for (const name of names) {
      expect(inline).toContain(`--color-${name}: var(--${name});`);
    }
  });
});
