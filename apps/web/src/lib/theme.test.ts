import { describe, expect, it, vi } from 'vitest';
import { stubMatchMedia } from '@/test/match-media';
import {
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  themeInitScript,
  type ThemePreference,
} from './theme';

function runInitScript(): void {
  // oxlint-disable-next-line typescript/no-implied-eval -- runs the inline script as the browser would
  new Function(themeInitScript())();
}

describe('parseThemePreference', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'system'],
    [null, 'system'],
    ['blue', 'system'],
    ['', 'system'],
  ])('parses %s as %s', (raw, expected) => {
    expect(parseThemePreference(raw)).toBe(expected);
  });
});

describe('resolveTheme', () => {
  it.each<[ThemePreference, boolean, string]>([
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ])('resolves %s (system dark: %s) to %s', (preference, dark, expected) => {
    expect(resolveTheme(preference, dark)).toBe(expected);
  });
});

describe('themeInitScript', () => {
  it('applies the stored preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    stubMatchMedia(false);
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the system without a stored preference', () => {
    stubMatchMedia(true);
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the system for an unknown stored value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'blue');
    stubMatchMedia(true);
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the system when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    stubMatchMedia(true);
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('falls back to light when matchMedia is missing too', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.stubGlobal('matchMedia', undefined);
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
