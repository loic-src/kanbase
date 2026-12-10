import { describe, expect, it } from 'vitest';
import { fold, highlights, matches } from './fold';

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

describe('highlights', () => {
  it('gives where the trimmed query shows, case and accents ignored', () => {
    expect(highlights('Été : planning de l’été', ' ete ')).toEqual([
      [0, 3],
      [20, 23],
    ]);
  });

  it('keeps an accent written apart with its letter', () => {
    const text = 'Cafe\u0301 noir';
    expect(highlights(text, 'café')).toEqual([[0, 5]]);
  });

  it('gives nothing for a blank query or no match', () => {
    expect(highlights('abc', '  ')).toEqual([]);
    expect(highlights('abc', 'x')).toEqual([]);
  });

  it('does not overlap the places found', () => {
    expect(highlights('aaaa', 'aa')).toEqual([
      [0, 2],
      [2, 4],
    ]);
  });
});
