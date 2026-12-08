import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stubMatchMedia } from '@/test/match-media';
import { THEME_STORAGE_KEY } from './theme';

const html = () => document.documentElement;

// A fresh module per test: it keeps unsaved choices for the page's lifetime.
let useTheme: typeof import('./use-theme').useTheme;
beforeEach(async () => {
  vi.resetModules();
  ({ useTheme } = await import('./use-theme'));
});

describe('useTheme', () => {
  it('stores and applies a chosen preference', () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());

    act(() => result.current.setPreference('dark'));

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(html().dataset.theme).toBe('dark');
    expect(result.current.preference).toBe('dark');
    expect(result.current.theme).toBe('dark');
  });

  it('applies a choice even when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());

    act(() => result.current.setPreference('dark'));

    expect(html().dataset.theme).toBe('dark');
    expect(result.current.preference).toBe('dark');
  });

  it('keeps a choice that storage refuses to save', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());

    act(() => result.current.setPreference('dark'));

    expect(html().dataset.theme).toBe('dark');
    expect(result.current.preference).toBe('dark');
  });

  it('follows the system live when the preference is system', () => {
    const change = stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');

    act(() => change(true));

    expect(html().dataset.theme).toBe('dark');
    expect(result.current.theme).toBe('dark');
  });

  it('ignores system changes with an explicit preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const change = stubMatchMedia(false);
    renderHook(() => useTheme());

    act(() => change(true));

    expect(html().dataset.theme).toBe('light');
  });

  it('treats an invalid stored value as system', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'blue');
    stubMatchMedia(true);
    const { result } = renderHook(() => useTheme());

    expect(result.current.preference).toBe('system');
    expect(result.current.theme).toBe('dark');
  });

  it('never overrides the theme set by the inline script on mount', () => {
    html().dataset.theme = 'dark';
    stubMatchMedia(true);
    // Each record keeps the value the attribute had before the change.
    const observer = new MutationObserver(() => {});
    observer.observe(html(), {
      attributeFilter: ['data-theme'],
      attributeOldValue: true,
    });

    renderHook(() => useTheme());
    const seen = observer.takeRecords().map((record) => record.oldValue);
    observer.disconnect();

    expect(seen).not.toContain('light');
    expect(html().dataset.theme).toBe('dark');
  });

  it('stops listening to the system when unmounted', () => {
    stubMatchMedia(false);
    const { unmount } = renderHook(() => useTheme());

    unmount();

    const query = matchMedia('(prefers-color-scheme: dark)');
    // oxlint-disable-next-line typescript/unbound-method -- a vi.fn() spy
    expect(query.removeEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function),
    );
  });
});
