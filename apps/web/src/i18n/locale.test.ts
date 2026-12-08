import { describe, expect, it } from 'vitest';
import { isLocale, negotiateLocale, resolveLocale } from './locale';

describe('negotiateLocale', () => {
  it.each([
    ['fr-FR,fr;q=0.9,en;q=0.8', 'fr'],
    ['fr-CA', 'fr'],
    ['FR', 'fr'],
    ['en-US,en;q=0.9', 'en'],
    ['de-DE,de;q=0.9,fr;q=0.5,en;q=0.3', 'fr'],
    ['de-DE,en;q=0.5', 'en'],
    ['en;q=0.2,fr;q=0.8', 'fr'],
    [' fr-BE ; q=0.7 , en ; q=0.6', 'fr'],
  ])('picks the preferred known language in %j', (header, expected) => {
    expect(negotiateLocale(header)).toBe(expected);
  });

  it.each([['de-DE'], [''], ['*'], ['fr;q=0'], ['fr;q=abc,de']])(
    'falls back to English for %j',
    (header) => {
      expect(negotiateLocale(header)).toBe('en');
    },
  );

  it('falls back to English without a header', () => {
    expect(negotiateLocale(null)).toBe('en');
  });
});

describe('resolveLocale', () => {
  it('prefers a valid cookie over the browser', () => {
    expect(resolveLocale('fr', 'en-US')).toBe('fr');
  });

  it('ignores an unknown cookie value', () => {
    expect(resolveLocale('de', 'fr-FR')).toBe('fr');
  });

  it('falls back to English with neither', () => {
    expect(resolveLocale(undefined, null)).toBe('en');
  });
});

describe('isLocale', () => {
  it('accepts only the app languages', () => {
    expect(isLocale('fr')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('EN')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
