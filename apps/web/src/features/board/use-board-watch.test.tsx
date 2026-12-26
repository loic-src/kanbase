import type { BoardDetail } from '@kanbase/shared';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { BOARDS_KEY, boardKey } from '../boards/queries';
import { useBoard } from './queries';
import { useBoardWatch } from './use-board-watch';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const shown: BoardDetail = {
  id: 'b1',
  title: 'Website',
  description: null,
  color: 'BLUE',
  createdAt: '2026-12-01T10:00:00.000Z',
  version: 3,
  live: true,
  lists: [],
};

/** The board as the API has it, and what it answers when it fails. */
let server: BoardDetail;
let boardFails: Error | null;
let versionFails: Error | null;
/** How long the board takes to load (ms). */
let boardTakes: number;

const asked = (path: string) =>
  api.mock.calls.filter(([called]) => called === path).length;
const loads = () => asked('/boards/b1');
const checks = () => asked('/boards/b1/version');
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Shows the board and watches it; the first check is over. */
async function watch(board = shown) {
  server = board;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  client.setQueryData(BOARDS_KEY, [board]);
  const { result } = renderHook(
    () => {
      const { data } = useBoard('b1');
      useBoardWatch(data, { paused: false });
      const save = useMutation({
        mutationFn: () => new Promise((resolve) => setTimeout(resolve, 7_000)),
      });
      return { data, save };
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await wait(100);
  expect(result.current.data).toEqual(board);
  api.mockClear();
  return { client, result };
}

beforeEach(() => {
  vi.useFakeTimers();
  boardFails = null;
  versionFails = null;
  boardTakes = 0;
  api.mockReset();
  api.mockImplementation((path: string) => {
    if (path === '/boards/b1/version')
      return versionFails
        ? Promise.reject(versionFails)
        : Promise.resolve({ version: server.version });
    if (boardFails) return Promise.reject(boardFails);
    const answer = server;
    return boardTakes
      ? new Promise((resolve) => setTimeout(() => resolve(answer), boardTakes))
      : Promise.resolve(answer);
  });
});

afterEach(() => {
  vi.useRealTimers();
  focusManager.setFocused(undefined);
  document.body.innerHTML = '';
});

describe('useBoardWatch', () => {
  it('checks a live board every 5 seconds, and loads it only when it is behind', async () => {
    const { result } = await watch();
    await wait(10_000);
    expect(checks()).toBe(2);
    expect(loads()).toBe(0);

    server = { ...shown, version: 4, title: 'New website' };
    await wait(5_000);
    expect(loads()).toBe(1);
    expect(result.current.data?.title).toBe('New website');

    await wait(10_000);
    expect(loads()).toBe(1);
  });

  it('ignores an answer older than the board', async () => {
    const { client } = await watch();
    // Loaded again after a change made here, past the last check.
    act(() => {
      client.setQueryData(boardKey('b1'), { ...shown, version: 5 });
    });
    await wait(5_000);
    expect(checks()).toBe(1);
    expect(loads()).toBe(0);
  });

  it('checks a board of one’s own only when the tab is shown again', async () => {
    await watch({ ...shown, live: false });
    await wait(20_000);
    expect(checks()).toBe(0);

    server = { ...shown, live: false, version: 4 };
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await wait(100);
    expect(checks()).toBe(1);
    expect(loads()).toBe(1);
  });

  it('stops while the tab is hidden, and checks at once when it is back', async () => {
    await watch();
    act(() => focusManager.setFocused(false));
    await wait(20_000);
    expect(checks()).toBe(0);

    act(() => focusManager.setFocused(true));
    await wait(100);
    expect(checks()).toBe(1);
  });

  it('waits while a change is being saved', async () => {
    const { result } = await watch();
    server = { ...shown, version: 4 };
    act(() => result.current.save.mutate());
    await wait(5_000);
    expect(checks()).toBe(1);
    expect(loads()).toBe(0);

    await wait(5_000);
    expect(loads()).toBe(1);
  });

  it('waits while something is dragged', async () => {
    await watch();
    server = { ...shown, version: 4 };
    document.body.innerHTML = '<span data-dragging></span>';
    await wait(5_000);
    expect(loads()).toBe(0);

    document.body.innerHTML = '';
    await wait(5_000);
    expect(loads()).toBe(1);
  });

  it('keeps the board as it is when a drag starts while it loads', async () => {
    const { result } = await watch();
    server = { ...shown, version: 4, title: 'New website' };
    boardTakes = 1_000;
    await wait(5_500);
    expect(loads()).toBe(1);
    document.body.innerHTML = '<span data-dragging></span>';
    await wait(1_000);
    expect(result.current.data?.title).toBe('Website');

    document.body.innerHTML = '';
    await wait(5_000);
    expect(result.current.data?.title).toBe('New website');
  });

  it('catches up after a drag on a board of one’s own', async () => {
    const { result } = await watch({ ...shown, live: false });
    server = { ...shown, live: false, version: 4, title: 'New website' };
    document.body.innerHTML = '<span data-dragging></span>';
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await wait(100);
    expect(loads()).toBe(0);

    document.body.innerHTML = '';
    await wait(5_000);
    expect(result.current.data?.title).toBe('New website');
    api.mockClear();
    await wait(20_000);
    expect(checks()).toBe(0);
  });

  it('tries again at the next check when the board could not be loaded', async () => {
    const { result } = await watch();
    server = { ...shown, version: 4, title: 'New website' };
    boardFails = new TypeError('network');
    await wait(5_000);
    expect(loads()).toBe(1);

    boardFails = null;
    await wait(5_000);
    expect(result.current.data?.title).toBe('New website');
  });

  it('keeps checking after a check that failed, the board untouched', async () => {
    const { result } = await watch();
    versionFails = new ApiError(500, undefined);
    await wait(5_000);
    expect(loads()).toBe(0);
    expect(result.current.data).toEqual(shown);

    versionFails = null;
    server = { ...shown, version: 4 };
    await wait(5_000);
    expect(loads()).toBe(1);
  });

  it('loads the board again when it is lost (404)', async () => {
    await watch();
    versionFails = new ApiError(404, undefined);
    boardFails = new ApiError(404, undefined);
    await wait(5_000);
    expect(loads()).toBe(1);
  });

  it('asks nothing of an API that gives no version', async () => {
    await watch({ ...shown, version: undefined, live: undefined });
    await wait(20_000);
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await wait(100);
    expect(api).not.toHaveBeenCalled();
  });

  it.each([
    ['title', { title: 'New website' }, true],
    ['color', { color: 'PINK' as const }, true],
    [
      'member',
      {
        members: [
          {
            id: 'u2',
            firstName: 'Hugo',
            lastName: 'Martin',
            email: 'hugo@example.com',
            role: 'EDITOR' as const,
          },
        ],
      },
      true,
    ],
    ['content only', {}, false],
  ])(
    'marks the list of boards stale for a new %s: %s',
    async (_, change, stale) => {
      const { client } = await watch();
      server = { ...shown, version: 4, ...change };
      await wait(5_000);
      expect(loads()).toBe(1);
      expect(client.getQueryState(BOARDS_KEY)?.isInvalidated).toBe(stale);
    },
  );

  it('marks the list of boards stale when a change made here brings the new title', async () => {
    const { client } = await watch();
    server = { ...shown, version: 5, title: 'New website' };
    act(() => {
      void client.invalidateQueries({ queryKey: boardKey('b1') });
    });
    await wait(100);
    expect(client.getQueryState(BOARDS_KEY)?.isInvalidated).toBe(true);
  });
});
