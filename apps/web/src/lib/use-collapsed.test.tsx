import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useCollapsed } from './use-collapsed';

const L1 = '11111111-1111-4111-8111-111111111111';
const L2 = '22222222-2222-4222-8222-222222222222';
const GONE = '99999999-9999-4999-8999-999999999999';
const KEY = 'kanbase-collapsed-lists:b1';

beforeEach(() => {
  localStorage.clear();
});

const collapsed = (lists = [L1, L2], boardId = 'b1') =>
  renderHook(() => useCollapsed(`kanbase-collapsed-lists:${boardId}`, lists));

describe('useCollapsed', () => {
  it('starts with every list open', () => {
    const { result } = collapsed();
    expect(result.current.isCollapsed(L1)).toBe(false);
    expect(result.current.isCollapsed(L2)).toBe(false);
  });

  it('collapses a list, then opens it again', () => {
    const { result } = collapsed();
    act(() => result.current.toggle(L1));
    expect(result.current.isCollapsed(L1)).toBe(true);
    expect(result.current.isCollapsed(L2)).toBe(false);
    act(() => result.current.toggle(L1));
    expect(result.current.isCollapsed(L1)).toBe(false);
  });

  it('keeps it in this browser, per board', () => {
    const first = collapsed();
    act(() => first.result.current.toggle(L2));
    expect(localStorage.getItem(KEY)).toBe(L2);
    expect(collapsed().result.current.isCollapsed(L2)).toBe(true);
    expect(collapsed([L2], 'b2').result.current.isCollapsed(L2)).toBe(false);
  });

  it('forgets the lists no longer on the board as it saves', () => {
    localStorage.setItem(KEY, `${GONE},${L1}`);
    const { result } = collapsed();
    act(() => result.current.toggle(L2));
    expect(localStorage.getItem(KEY)).toBe(`${L1},${L2}`);
  });

  it('ignores a stored value it cannot read', () => {
    localStorage.setItem(KEY, '<script>');
    expect(collapsed().result.current.isCollapsed(L1)).toBe(false);
  });
});
