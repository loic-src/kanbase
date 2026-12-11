import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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

  it('maps the radii the DS lacks to its nearest one', () => {
    // shadcn components use rounded-xs and rounded-xl to rounded-4xl:
    // without a value they would generate no CSS (square corners).
    const theme = block(globals, '@theme');
    expect(value(theme, 'radius-xs')).toBe('var(--radius-sm)');
    for (const size of ['xl', '2xl', '3xl', '4xl']) {
      expect(value(theme, `radius-${size}`), `radius-${size}`).toBe(
        'var(--radius-lg)',
      );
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

describe('components', () => {
  it('take their colours from the tokens, never literal values', () => {
    // The flags keep their own colours (design system Menu sheet).
    const allowed = new Set(['features/account/flags.tsx']);
    // Tests run from apps/web.
    const root = join(process.cwd(), 'src');
    const files = readdirSync(root, {
      recursive: true,
      encoding: 'utf8',
    }).filter(
      (file) =>
        /^(components|features)\/.*\.tsx$/.test(file) &&
        !file.endsWith('.test.tsx') &&
        !allowed.has(file),
    );
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const source = readFileSync(join(root, file), 'utf8');
      expect(source, file).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });
});

describe('list-slab', () => {
  it("draws the logo's middle slab: isometric, rounded, 16 × 12", () => {
    const slab = block(globals, '@utility list-slab');
    expect(slab).toContain('width: 16px;');
    expect(slab).toContain('height: 12px;');
    expect(slab).toContain('matrix(.866 .5 -.866 .5 0 0)');
    expect(slab).toContain("rx='6'");
  });
});
