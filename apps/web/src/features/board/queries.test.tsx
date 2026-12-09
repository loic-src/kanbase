import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { useBoards, useDeleteBoard } from '../boards/queries';
import { isMissingBoard, useBoard } from './queries';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

const detail = {
  id: 'b1',
  title: 'Site',
  description: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: [],
};

beforeEach(() => {
  api.mockReset();
});

describe('useBoard', () => {
  it('loads the whole board', async () => {
    api.mockResolvedValue(detail);
    const { wrapper } = setup();
    const { result } = renderHook(() => useBoard('b1'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(detail));
    expect(api).toHaveBeenCalledWith('/boards/b1', {
      signal: expect.any(AbortSignal),
    });
  });
});

describe('isMissingBoard', () => {
  it('is true for a 404, and for a 400 (an id that is no UUID)', () => {
    expect(isMissingBoard(new ApiError(404, undefined))).toBe(true);
    expect(isMissingBoard(new ApiError(400, undefined))).toBe(true);
  });

  it('is false for other failures', () => {
    expect(isMissingBoard(new ApiError(500, undefined))).toBe(false);
    expect(isMissingBoard(new TypeError('Failed to fetch'))).toBe(false);
  });
});

describe('useDeleteBoard on the board page', () => {
  it('marks the deleted board stale instead of loading it again', async () => {
    api.mockImplementation((path: string) =>
      Promise.resolve(path === '/boards' ? [] : detail),
    );
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => ({
        boards: useBoards(),
        board: useBoard('b1'),
        remove: useDeleteBoard(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.board.data).toBeDefined());
    await waitFor(() => expect(result.current.boards.data).toBeDefined());
    api.mockClear();

    await act(() => result.current.remove.mutateAsync('b1'));

    // Only the DELETE: no GET of the board, which would answer 404.
    expect(api.mock.calls.filter(([path]) => path === '/boards/b1')).toEqual([
      ['/boards/b1', { method: 'DELETE' }],
    ]);
    expect(
      client
        .getQueryCache()
        .find({ queryKey: ['boards', 'b1'] })
        ?.isStale(),
    ).toBe(true);
    expect(api).toHaveBeenCalledWith('/boards', expect.anything());
  });
});
