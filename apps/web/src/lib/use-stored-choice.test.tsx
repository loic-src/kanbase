import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoredChoice } from './use-stored-choice';

type Fruit = 'apple' | 'pear';
const isFruit = (value: unknown): value is Fruit =>
  value === 'apple' || value === 'pear';
const KEY = 'kanbase-test-fruit';
const useFruit = () => useStoredChoice(KEY, isFruit, 'apple');

beforeEach(() => {
  localStorage.clear();
});

describe('useStoredChoice', () => {
  it('gives the fallback when nothing is stored', () => {
    expect(renderHook(useFruit).result.current[0]).toBe('apple');
  });

  it('reads the stored choice', () => {
    localStorage.setItem(KEY, 'pear');
    expect(renderHook(useFruit).result.current[0]).toBe('pear');
  });

  it('ignores a stored value it does not know', () => {
    localStorage.setItem(KEY, 'plum');
    expect(renderHook(useFruit).result.current[0]).toBe('apple');
  });

  it('stores a new choice and tells every user of the key', () => {
    const first = renderHook(useFruit);
    const second = renderHook(useFruit);
    act(() => first.result.current[1]('pear'));
    expect(localStorage.getItem(KEY)).toBe('pear');
    expect(second.result.current[0]).toBe('pear');
  });

  it('keeps the choice for the page when storage fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const { result } = renderHook(useFruit);
    act(() => result.current[1]('pear'));
    expect(result.current[0]).toBe('pear');
  });
});
