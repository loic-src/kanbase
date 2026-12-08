import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('lets the later Tailwind class win', () => {
    expect(cn('px-2 text-ink', 'px-4')).toBe('text-ink px-4');
  });

  it('drops falsy values', () => {
    expect(cn('a', false, undefined, 'b')).toBe('a b');
  });

  it('merges design system colours as colours', () => {
    expect(cn('text-ink-muted', 'text-brand')).toBe('text-brand');
  });
});
