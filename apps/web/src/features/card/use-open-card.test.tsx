import { act, renderHook } from '@testing-library/react';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { useOpenCard } from './use-open-card';

let search = '';
vi.mock('next/navigation', () => ({
  usePathname: () => '/boards/b1',
  useSearchParams: () => new URLSearchParams(search),
}));

// The history entry is written at once (no server round trip, which a
// quick close could beat), and Next follows it in useSearchParams.
let push: MockInstance;
let replace: MockInstance;
let back: MockInstance;

beforeEach(() => {
  push = vi.spyOn(window.history, 'pushState').mockImplementation(() => {});
  replace = vi
    .spyOn(window.history, 'replaceState')
    .mockImplementation(() => {});
  back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
  search = '';
});

describe('useOpenCard', () => {
  it('reads the open card from the address', () => {
    search = 'card=c1';
    const { result } = renderHook(() => useOpenCard());
    expect(result.current.cardId).toBe('c1');
  });

  it('opens a card at its own address', () => {
    const { result } = renderHook(() => useOpenCard());
    act(() => result.current.open('c1'));
    expect(result.current.cardId).toBe('c1');
    expect(push).toHaveBeenCalledWith(null, '', '/boards/b1?card=c1');
  });

  it('goes back on close when it opened the card itself', () => {
    const { result } = renderHook(() => useOpenCard());
    act(() => result.current.open('c1'));
    act(() => result.current.close());
    expect(result.current.cardId).toBeNull();
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('never goes back from a card opened by its link: that could leave the site', () => {
    search = 'card=c1';
    const { result } = renderHook(() => useOpenCard());
    act(() => result.current.close());
    expect(result.current.cardId).toBeNull();
    expect(back).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(null, '', '/boards/b1');
  });

  it('follows the address when it changes (Back, Forward)', () => {
    search = 'card=c1';
    const { result, rerender } = renderHook(() => useOpenCard());
    search = '';
    rerender();
    expect(result.current.cardId).toBeNull();
    search = 'card=c2';
    rerender();
    expect(result.current.cardId).toBe('c2');
  });
});
