import { describe, expect, it } from 'vitest';
import { excerpt, fold, highlights, matches } from './fold';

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

describe('excerpt', () => {
  const text = 'Factures et notes de frais, puis la compta annuelle';

  it('starts a few words before a match found far in the text', () => {
    expect(excerpt(text, 'COMPTA', { lead: 20, before: 12 })).toBe(
      '… puis la compta annuelle',
    );
  });

  it('keeps the whole text when the match comes early', () => {
    expect(excerpt(text, 'notes', { lead: 20, before: 12 })).toBe(text);
  });

  it('keeps the whole text without a match or a query', () => {
    expect(excerpt(text, 'devis', { lead: 20, before: 12 })).toBe(text);
    expect(excerpt(text, ' ', { lead: 20, before: 12 })).toBe(text);
  });

  it('starts at the match when no word begins before it', () => {
    const long = 'x'.repeat(40) + 'compta';
    expect(excerpt(long, 'compta', { lead: 20, before: 12 })).toBe('…compta');
  });
});
