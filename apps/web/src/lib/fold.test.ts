import { describe, expect, it } from 'vitest';
import { excerpt, fold, highlights, matches } from './fold';

describe('fold', () => {
  it('drops accents and case', () => {
    expect(fold('Résumé')).toBe('resume');
  });
});

describe('matches', () => {
  it('finds the trimmed query, case and accents ignored', () => {
    expect(matches('  CAFÉ ', 'Planning cafe')).toBe(true);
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
    expect(highlights('Café: a plan for the café', ' cafe ')).toEqual([
      [0, 4],
      [21, 25],
    ]);
  });

  it('keeps an accent written apart with its letter', () => {
    const text = 'Cafe\u0301 plan';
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
  const text = 'Invoices and expense notes, then the yearly accounts';

  it('starts a few words before a match found far in the text', () => {
    expect(excerpt(text, 'YEARLY', { lead: 20, before: 12 })).toBe(
      '… then the yearly accounts',
    );
  });

  it('keeps the whole text when the match comes early', () => {
    expect(excerpt(text, 'expense', { lead: 20, before: 12 })).toBe(text);
  });

  it('keeps the whole text without a match or a query', () => {
    expect(excerpt(text, 'quote', { lead: 20, before: 12 })).toBe(text);
    expect(excerpt(text, ' ', { lead: 20, before: 12 })).toBe(text);
  });

  it('starts at the match when no word begins before it', () => {
    const long = 'x'.repeat(40) + 'accounts';
    expect(excerpt(long, 'accounts', { lead: 20, before: 12 })).toBe(
      '…accounts',
    );
  });
});
