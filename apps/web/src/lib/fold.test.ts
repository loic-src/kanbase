import { describe, expect, it } from 'vitest';
import { fold, matches } from './fold';

describe('fold', () => {
  it('drops accents and case', () => {
    expect(fold('Comptabilité')).toBe('comptabilite');
  });
});

describe('matches', () => {
  it('finds the trimmed query, case and accents ignored', () => {
    expect(matches('  ÉTÉ ', 'Planning été')).toBe(true);
  });

  it('accepts anything when the query is blank', () => {
    expect(matches('', null)).toBe(true);
    expect(matches('   ', 'abc')).toBe(true);
  });

  it('looks in every text, skipping null ones', () => {
    expect(matches('x', null, 'abc')).toBe(false);
    expect(matches('bc', null, 'abc')).toBe(true);
  });
});
