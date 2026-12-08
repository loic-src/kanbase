import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { useBoards, useCreateBoard } from './queries';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const board = (id: string, createdAt: string) => ({
  id,
  title: id,
  description: null,
  icon: 'board',
  createdAt,
});

beforeEach(() => {
  api.mockReset();
});

describe('useBoards', () => {
  it('lists the boards, newest first', async () => {
    api.mockResolvedValue([
      board('old', '2026-11-01T10:00:00.000Z'),
      board('new', '2026-12-01T10:00:00.000Z'),
    ]);
    const { result } = renderHook(() => useBoards(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.map((b) => b.id)).toEqual(['new', 'old']);
    expect(api).toHaveBeenCalledWith('/boards', expect.anything());
  });
});

describe('useCreateBoard', () => {
  it('creates the board, then lists the boards again', async () => {
    api.mockResolvedValue([]);
    const { result } = renderHook(
      () => ({ boards: useBoards(), create: useCreateBoard() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.boards.data).toBeDefined());
    api.mockClear();

    api.mockResolvedValueOnce(board('b1', '2026-12-08T10:00:00.000Z'));
    await act(() =>
      result.current.create.mutateAsync({ title: 'X', locale: 'fr' }),
    );

    expect(api).toHaveBeenNthCalledWith(1, '/boards', {
      method: 'POST',
      body: { title: 'X', locale: 'fr' },
    });
    await waitFor(() =>
      expect(api).toHaveBeenNthCalledWith(2, '/boards', expect.anything()),
    );
  });
});
