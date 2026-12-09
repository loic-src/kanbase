import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD_SORT_KEY, useBoardSort } from './use-board-sort';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('useBoardSort', () => {
  it('puts the newest first by default', () => {
    const { result } = renderHook(() => useBoardSort());
    expect(result.current[0]).toBe('newest');
  });

  it('reads the saved sort', () => {
    localStorage.setItem(BOARD_SORT_KEY, 'name');
    const { result } = renderHook(() => useBoardSort());
    expect(result.current[0]).toBe('name');
  });

  it('ignores an unknown saved value', () => {
    localStorage.setItem(BOARD_SORT_KEY, 'recent');
    const { result } = renderHook(() => useBoardSort());
    expect(result.current[0]).toBe('newest');
  });

  it('saves the chosen sort', () => {
    const { result } = renderHook(() => useBoardSort());
    act(() => result.current[1]('oldest'));
    expect(result.current[0]).toBe('oldest');
    expect(localStorage.getItem(BOARD_SORT_KEY)).toBe('oldest');
  });

  it('keeps the choice for the page when storage fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const { result } = renderHook(() => useBoardSort());
    act(() => result.current[1]('name'));
    expect(result.current[0]).toBe('name');
  });
});
