import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { useBoards, useDeleteBoard } from '../boards/queries';
import {
  isMissingBoard,
  useBoard,
  useChangeCard,
  useChangeList,
  useCreateCard,
  useCreateChecklistItem,
  useCreateList,
  useDeleteCard,
  useDeleteChecklistItem,
  useDeleteList,
  useMoveCard,
  useMoveCardToBoard,
  useMoveChecklistItem,
  useMoveList,
  useToggleChecklistItem,
  useUpdateCard,
  useUpdateChecklistItem,
  useUpdateList,
} from './queries';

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
  title: 'Website',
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

/** The board page's query, watched, so a refresh loads it again. */
function withBoard<T>(hook: () => T) {
  const { wrapper } = setup();
  return renderHook(
    () => {
      useBoard('b1');
      return hook();
    },
    { wrapper },
  );
}

/** GET /boards/b1 answers the board; anything else, `answer`. */
function answering(answer: () => Promise<unknown>) {
  api.mockImplementation((path) =>
    path === '/boards/b1' ? Promise.resolve(detail) : answer(),
  );
}

const paths = () => api.mock.calls.map(([path]) => path);

describe('list and card requests', () => {
  it('adds a card, resolving once the board is loaded again', async () => {
    const card = { id: 'c1', listId: 'l1', title: 'Quote' };
    answering(() => Promise.resolve(card));
    const { result } = withBoard(() => useCreateCard('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    let created: unknown;
    await act(async () => {
      created = await result.current.mutateAsync({
        listId: 'l1',
        title: 'Quote',
      });
    });
    expect(created).toEqual(card);
    expect(api).toHaveBeenCalledWith('/cards', {
      method: 'POST',
      body: { listId: 'l1', title: 'Quote' },
    });
    expect(paths()).toEqual(['/boards/b1', '/cards', '/boards/b1']);
  });

  it('adds a list to the board', async () => {
    answering(() => Promise.resolve({ id: 'l9' }));
    const { result } = withBoard(() => useCreateList('b1'));
    await act(async () => {
      await result.current.mutateAsync('Testing');
    });
    expect(api).toHaveBeenCalledWith('/lists', {
      method: 'POST',
      body: { boardId: 'b1', title: 'Testing' },
    });
    expect(paths().at(-1)).toBe('/boards/b1');
  });

  it('renames or moves a list', async () => {
    answering(() => Promise.resolve({ id: 'l1' }));
    const { result } = withBoard(() => useUpdateList('b1'));
    await act(async () => {
      await result.current.mutateAsync({ id: 'l1', title: 'In review' });
    });
    expect(api).toHaveBeenCalledWith('/lists/l1', {
      method: 'PATCH',
      body: { title: 'In review' },
    });
    await act(async () => {
      await result.current.mutateAsync({ id: 'l1', position: 4 });
    });
    expect(api).toHaveBeenCalledWith('/lists/l1', {
      method: 'PATCH',
      body: { position: 4 },
    });
  });

  it('loads the board again when the list is gone (404)', async () => {
    answering(() => Promise.reject(new ApiError(404, undefined)));
    const { result } = withBoard(() => useUpdateList('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current
        .mutateAsync({ id: 'l1', title: 'X' })
        .catch(() => {});
    });
    await waitFor(() =>
      expect(paths()).toEqual(['/boards/b1', '/lists/l1', '/boards/b1']),
    );
  });

  it('does not load the board again after a network failure', async () => {
    answering(() => Promise.reject(new TypeError('Failed to fetch')));
    const { result } = withBoard(() => useUpdateList('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current
        .mutateAsync({ id: 'l1', title: 'X' })
        .catch(() => {});
    });
    expect(paths()).toEqual(['/boards/b1', '/lists/l1']);
  });

  it('deletes a list; one already gone counts as deleted', async () => {
    answering(() => Promise.reject(new ApiError(404, undefined)));
    const { result } = withBoard(() => useDeleteList('b1'));
    await act(async () => {
      await result.current.mutateAsync({ id: 'l2' });
    });
    expect(api).toHaveBeenCalledWith('/lists/l2', { method: 'DELETE' });
    expect(paths().at(-1)).toBe('/boards/b1');
  });
});

describe('card requests', () => {
  it('changes a card, resolving once the board is loaded again', async () => {
    answering(() => Promise.resolve({ id: 'c1' }));
    const { result } = withBoard(() => useUpdateCard('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.mutateAsync({ id: 'c1', priority: null });
    });
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { priority: null },
    });
    expect(paths()).toEqual(['/boards/b1', '/cards/c1', '/boards/b1']);
  });

  it('loads the board again when the card is gone (404), then fails', async () => {
    answering(() => Promise.reject(new ApiError(404, undefined)));
    const { result } = withBoard(() => useUpdateCard('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    let failed: unknown;
    await act(async () => {
      await result.current
        .mutateAsync({ id: 'c1', title: 'X' })
        .catch((error: unknown) => (failed = error));
    });
    expect(failed).toBeInstanceOf(ApiError);
    await waitFor(() =>
      expect(paths()).toEqual(['/boards/b1', '/cards/c1', '/boards/b1']),
    );
  });

  it('moves a card to another board, loading both boards again', async () => {
    api.mockImplementation((path) =>
      path === '/cards/c1'
        ? Promise.resolve({ id: 'c1' })
        : Promise.resolve({ ...detail, id: path.slice('/boards/'.length) }),
    );
    const { wrapper } = setup();
    const { result } = renderHook(
      () => {
        useBoard('b1');
        useBoard('b2');
        return useMoveCardToBoard('b1');
      },
      { wrapper },
    );
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    await act(async () => {
      await result.current.mutateAsync({
        id: 'c1',
        listId: 'l9',
        toBoardId: 'b2',
      });
    });
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { listId: 'l9' },
    });
    expect(paths().slice(3).sort()).toEqual(['/boards/b1', '/boards/b2']);
  });

  it('deletes a card; one already gone counts as deleted', async () => {
    answering(() => Promise.reject(new ApiError(404, undefined)));
    const { result } = withBoard(() => useDeleteCard('b1'));
    await act(async () => {
      await result.current.mutateAsync('c1');
    });
    expect(api).toHaveBeenCalledWith('/cards/c1', { method: 'DELETE' });
    expect(paths().at(-1)).toBe('/boards/b1');
  });
});

describe('checklist requests', () => {
  const item = (done: boolean) => ({
    id: 'i1',
    cardId: 'c1',
    text: 'Mockup',
    done,
    position: 1,
  });
  const withItem = (done: boolean) => ({
    ...detail,
    lists: [
      {
        id: 'l1',
        boardId: 'b1',
        title: 'To do',
        position: 1,
        color: 'TURQUOISE',
        cards: [
          {
            id: 'c1',
            listId: 'l1',
            title: 'Gallery',
            description: null,
            priority: null,
            dueDate: null,
            position: 1,
            archived: false,
            checklist: [item(done)],
          },
        ],
      },
    ],
  });
  const doneInCache = (client: QueryClient) =>
    (client.getQueryData(['boards', 'b1']) as ReturnType<typeof withItem>)
      .lists[0]!.cards[0]!.checklist[0]!.done;

  it('adds an item, resolving once the board is loaded again', async () => {
    answering(() => Promise.resolve(item(false)));
    const { result } = withBoard(() => useCreateChecklistItem('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.mutateAsync({ cardId: 'c1', text: 'Mockup' });
    });
    expect(api).toHaveBeenCalledWith('/cards/c1/checklist', {
      method: 'POST',
      body: { text: 'Mockup' },
    });
    expect(paths()).toEqual([
      '/boards/b1',
      '/cards/c1/checklist',
      '/boards/b1',
    ]);
  });

  it('renames an item, resolving once the board is loaded again', async () => {
    answering(() => Promise.resolve(item(false)));
    const { result } = withBoard(() => useUpdateChecklistItem('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.mutateAsync({ id: 'i1', text: 'Other' });
    });
    expect(api).toHaveBeenCalledWith('/checklist/i1', {
      method: 'PATCH',
      body: { text: 'Other' },
    });
    expect(paths().at(-1)).toBe('/boards/b1');
  });

  it('deletes an item; one already gone counts as deleted', async () => {
    answering(() => Promise.reject(new ApiError(404, undefined)));
    const { result } = withBoard(() => useDeleteChecklistItem('b1'));
    await act(async () => {
      await result.current.mutateAsync('i1');
    });
    expect(api).toHaveBeenCalledWith('/checklist/i1', { method: 'DELETE' });
    expect(paths().at(-1)).toBe('/boards/b1');
  });

  it('checks an item at once, before the API answers', async () => {
    let answer: (value: unknown) => void = () => {};
    api.mockImplementation((path) =>
      path === '/boards/b1'
        ? Promise.resolve(withItem(false))
        : new Promise((resolve) => (answer = resolve)),
    );
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => {
        useBoard('b1');
        return useToggleChecklistItem('b1');
      },
      { wrapper },
    );
    await waitFor(() =>
      expect(client.getQueryData(['boards', 'b1'])).toBeDefined(),
    );
    act(() => result.current.mutate({ id: 'i1', done: true }));
    await waitFor(() => expect(doneInCache(client)).toBe(true));
    expect(api).toHaveBeenCalledWith('/checklist/i1', {
      method: 'PATCH',
      body: { done: true },
    });
    answer(item(true));
    await waitFor(() => expect(paths().at(-1)).toBe('/boards/b1'));
  });

  it('puts the box back when the API fails', async () => {
    api.mockImplementation((path) =>
      path === '/boards/b1'
        ? Promise.resolve(withItem(false))
        : Promise.reject(new TypeError('Failed to fetch')),
    );
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => {
        useBoard('b1');
        return useToggleChecklistItem('b1');
      },
      { wrapper },
    );
    await waitFor(() =>
      expect(client.getQueryData(['boards', 'b1'])).toBeDefined(),
    );
    await act(async () => {
      await result.current
        .mutateAsync({ id: 'i1', done: true })
        .catch(() => undefined);
    });
    expect(doneInCache(client)).toBe(false);
  });
});

describe('changes shown at once', () => {
  const card = (id: string, listId: string, position: number) => ({
    id,
    listId,
    title: id,
    description: null,
    priority: null,
    dueDate: null,
    position,
    archived: false,
    checklist:
      id === 'c1'
        ? [
            { id: 'i1', cardId: 'c1', text: 'One', done: false, position: 1 },
            { id: 'i2', cardId: 'c1', text: 'Two', done: false, position: 2 },
          ]
        : [],
  });
  const list = (
    id: string,
    position: number,
    cards: ReturnType<typeof card>[],
  ) => ({
    id,
    boardId: 'b1',
    title: id,
    position,
    color: 'TURQUOISE',
    done: false,
    cards,
  });
  const board = {
    ...detail,
    lists: [
      list('l1', 1, [card('c1', 'l1', 1), card('c2', 'l1', 2)]),
      list('l2', 2, [card('c3', 'l2', 1)]),
    ],
  };
  type Board = typeof board;

  /**
   * The board loads once; later loads fail (the network is down), so what
   * the cache shows after a failed move is the move's own doing.
   */
  function moving<T>(hook: () => T, answer: () => Promise<unknown>) {
    let loads = 0;
    api.mockImplementation((path) => {
      if (path !== '/boards/b1') return answer();
      loads += 1;
      return loads === 1
        ? Promise.resolve(board)
        : Promise.reject(new TypeError('Failed to fetch'));
    });
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => {
        useBoard('b1');
        return hook();
      },
      { wrapper },
    );
    const cached = () => client.getQueryData<Board>(['boards', 'b1'])!;
    const ids = (cards: { id: string }[]) => cards.map((c) => c.id);
    return { client, result, cached, ids };
  }
  const loaded = async (client: QueryClient) =>
    waitFor(() => expect(client.getQueryData(['boards', 'b1'])).toBeDefined());
  const pending = () => new Promise(() => {});
  const failing = () => Promise.reject(new TypeError('Failed to fetch'));
  /** An answer that fails when `fail()` is called. */
  function failLater() {
    let reject: (reason: unknown) => void = () => {};
    return {
      answer: () => new Promise((_, no) => (reject = no)),
      fail: () => reject(new TypeError('Failed to fetch')),
    };
  }

  it('moves a card to another list at once, before the API answers', async () => {
    const { client, result, cached, ids } = moving(
      () => useMoveCard('b1'),
      pending,
    );
    await loaded(client);
    act(() => result.current.mutate({ id: 'c1', listId: 'l2', position: 2 }));
    await waitFor(() =>
      expect(ids(cached().lists[1]!.cards)).toEqual(['c3', 'c1']),
    );
    expect(ids(cached().lists[0]!.cards)).toEqual(['c2']);
    expect(cached().lists[1]!.cards[1]).toMatchObject({
      listId: 'l2',
      position: 2,
    });
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { listId: 'l2', position: 2 },
    });
  });

  it('puts the card back where it was when the API fails, keeping other changes', async () => {
    const { client, result, cached, ids } = moving(
      () => useMoveCard('b1'),
      failing,
    );
    await loaded(client);
    await act(async () => {
      const move = result.current.mutateAsync({
        id: 'c1',
        listId: 'l2',
        position: 0,
      });
      // Another card renamed meanwhile.
      client.setQueryData<Board>(['boards', 'b1'], (now) => ({
        ...now!,
        lists: now!.lists.map((l) => ({
          ...l,
          cards: l.cards.map((c) =>
            c.id === 'c3' ? { ...c, title: 'Renamed' } : c,
          ),
        })),
      }));
      await move.catch(() => undefined);
    });
    expect(ids(cached().lists[0]!.cards)).toEqual(['c1', 'c2']);
    expect(cached().lists[0]!.cards[0]).toMatchObject({
      listId: 'l1',
      position: 1,
    });
    expect(ids(cached().lists[1]!.cards)).toEqual(['c3']);
    expect(cached().lists[1]!.cards[0]!.title).toBe('Renamed');
  });

  it('keeps the card where it is when its old list is gone by the failure', async () => {
    const later = failLater();
    const { client, result, cached, ids } = moving(
      () => useMoveCard('b1'),
      later.answer,
    );
    await loaded(client);
    let move: Promise<unknown> = Promise.resolve();
    act(() => {
      move = result.current.mutateAsync({
        id: 'c1',
        listId: 'l2',
        position: 0,
      });
    });
    await waitFor(() =>
      expect(ids(cached().lists[1]!.cards)).toEqual(['c1', 'c3']),
    );
    // Its old list deleted meanwhile.
    act(() => {
      client.setQueryData<Board>(['boards', 'b1'], (now) => ({
        ...now!,
        lists: now!.lists.filter((l) => l.id !== 'l1'),
      }));
    });
    await act(async () => {
      later.fail();
      await move.catch(() => undefined);
    });
    expect(ids(cached().lists[0]!.cards)).toEqual(['c1', 'c3']);
  });

  it('moves a list at once, and puts it back when the API fails', async () => {
    const later = failLater();
    const { client, result, cached, ids } = moving(
      () => useMoveList('b1'),
      later.answer,
    );
    await loaded(client);
    let move: Promise<unknown> = Promise.resolve();
    act(() => {
      move = result.current.mutateAsync({ id: 'l1', position: 3 });
    });
    await waitFor(() => expect(ids(cached().lists)).toEqual(['l2', 'l1']));
    expect(api).toHaveBeenCalledWith('/lists/l1', {
      method: 'PATCH',
      body: { position: 3 },
    });
    await act(async () => {
      later.fail();
      await move.catch(() => undefined);
    });
    expect(ids(cached().lists)).toEqual(['l1', 'l2']);
    expect(cached().lists[0]!.position).toBe(1);
  });

  it('moves a checklist item at once, and puts it back when the API fails', async () => {
    const later = failLater();
    const { client, result, cached, ids } = moving(
      () => useMoveChecklistItem('b1'),
      later.answer,
    );
    await loaded(client);
    const items = () => cached().lists[0]!.cards[0]!.checklist;
    let move: Promise<unknown> = Promise.resolve();
    act(() => {
      move = result.current.mutateAsync({ id: 'i1', position: 3 });
    });
    await waitFor(() => expect(ids(items())).toEqual(['i2', 'i1']));
    expect(api).toHaveBeenCalledWith('/checklist/i1', {
      method: 'PATCH',
      body: { position: 3 },
    });
    await act(async () => {
      later.fail();
      await move.catch(() => undefined);
    });
    expect(ids(items())).toEqual(['i1', 'i2']);
  });

  it('sends quick moves one after the other, loading the board once at the end', async () => {
    const answers: ((value: unknown) => void)[] = [];
    api.mockImplementation((path) =>
      path === '/boards/b1'
        ? Promise.resolve(board)
        : new Promise((resolve) => answers.push(resolve)),
    );
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => {
        useBoard('b1');
        return useMoveChecklistItem('b1');
      },
      { wrapper },
    );
    await loaded(client);
    const items = () =>
      client
        .getQueryData<Board>(['boards', 'b1'])!
        .lists[0]!.cards[0]!.checklist.map((item) => item.id);
    act(() => {
      result.current.mutate({ id: 'i1', position: 3 });
      result.current.mutate({ id: 'i1', position: 0 });
    });
    // Both shown at once, but the second waits for the first's answer.
    await waitFor(() => expect(items()).toEqual(['i1', 'i2']));
    expect(paths().filter((path) => path === '/checklist/i1')).toHaveLength(1);
    await act(async () => {
      answers[0]!({});
    });
    await waitFor(() =>
      expect(paths().filter((path) => path === '/checklist/i1')).toHaveLength(
        2,
      ),
    );
    // No reload in between: it would show the first move only.
    expect(paths().filter((path) => path === '/boards/b1')).toHaveLength(1);
    await act(async () => {
      answers[1]!({});
    });
    await waitFor(() =>
      expect(paths().filter((path) => path === '/boards/b1')).toHaveLength(2),
    );
  });

  it('loads the board again once a move is saved', async () => {
    api.mockImplementation((path) =>
      path === '/boards/b1' ? Promise.resolve(board) : Promise.resolve({}),
    );
    const { result } = withBoard(() => useMoveList('b1'));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.mutateAsync({ id: 'l2', position: 0 });
    });
    expect(paths()).toEqual(['/boards/b1', '/lists/l2', '/boards/b1']);
  });

  it('changes a card at once, before the API answers', async () => {
    const { client, result, cached } = moving(
      () => useChangeCard('b1'),
      pending,
    );
    await loaded(client);
    act(() =>
      result.current.mutate({ id: 'c2', priority: 'HIGH', archived: true }),
    );
    await waitFor(() =>
      expect(cached().lists[0]!.cards[1]).toMatchObject({
        priority: 'HIGH',
        archived: true,
      }),
    );
    expect(api).toHaveBeenCalledWith('/cards/c2', {
      method: 'PATCH',
      body: { priority: 'HIGH', archived: true },
    });
  });

  it('puts back only what it changed when the API fails', async () => {
    const later = failLater();
    const { client, result, cached } = moving(
      () => useChangeCard('b1'),
      later.answer,
    );
    await loaded(client);
    let change: Promise<unknown> = Promise.resolve();
    act(() => {
      change = result.current.mutateAsync({
        id: 'c2',
        dueDate: '2026-12-24T12:00:00.000Z',
      });
    });
    await waitFor(() =>
      expect(cached().lists[0]!.cards[1]!.dueDate).toBe(
        '2026-12-24T12:00:00.000Z',
      ),
    );
    // Its title changed meanwhile.
    act(() => {
      client.setQueryData<Board>(['boards', 'b1'], (now) => ({
        ...now!,
        lists: now!.lists.map((l) => ({
          ...l,
          cards: l.cards.map((c) =>
            c.id === 'c2' ? { ...c, title: 'Renamed' } : c,
          ),
        })),
      }));
    });
    await act(async () => {
      later.fail();
      await change.catch(() => undefined);
    });
    expect(cached().lists[0]!.cards[1]).toMatchObject({
      dueDate: null,
      title: 'Renamed',
    });
  });

  it('changes a list color at once, and puts it back when the API fails', async () => {
    const later = failLater();
    const { client, result, cached } = moving(
      () => useChangeList('b1'),
      later.answer,
    );
    await loaded(client);
    let change: Promise<unknown> = Promise.resolve();
    act(() => {
      change = result.current.mutateAsync({ id: 'l2', color: 'RED' });
    });
    await waitFor(() => expect(cached().lists[1]!.color).toBe('RED'));
    expect(api).toHaveBeenCalledWith('/lists/l2', {
      method: 'PATCH',
      body: { color: 'RED' },
    });
    await act(async () => {
      later.fail();
      await change.catch(() => undefined);
    });
    expect(cached().lists[1]!.color).toBe('TURQUOISE');
  });

  it('changes a list status at once; a failure puts it back, not a color changed meanwhile', async () => {
    const later = failLater();
    const { client, result, cached } = moving(
      () => useChangeList('b1'),
      later.answer,
    );
    await loaded(client);
    let change: Promise<unknown> = Promise.resolve();
    act(() => {
      change = result.current.mutateAsync({ id: 'l2', done: true });
    });
    await waitFor(() => expect(cached().lists[1]!.done).toBe(true));
    expect(api).toHaveBeenCalledWith('/lists/l2', {
      method: 'PATCH',
      body: { done: true },
    });
    act(() => {
      client.setQueryData<Board>(['boards', 'b1'], (now) => ({
        ...now!,
        lists: now!.lists.map((l) => ({ ...l, color: 'PINK' })),
      }));
    });
    await act(async () => {
      later.fail();
      await change.catch(() => undefined);
    });
    expect(cached().lists[1]!.done).toBe(false);
    expect(cached().lists[1]!.color).toBe('PINK');
  });

  it('deletes a checklist item at once, and puts it back when the API fails', async () => {
    const later = failLater();
    const { client, result, cached, ids } = moving(
      () => useDeleteChecklistItem('b1'),
      later.answer,
    );
    await loaded(client);
    const items = () => cached().lists[0]!.cards[0]!.checklist;
    let removal: Promise<unknown> = Promise.resolve();
    act(() => {
      removal = result.current.mutateAsync('i1');
    });
    await waitFor(() => expect(ids(items())).toEqual(['i2']));
    await act(async () => {
      later.fail();
      await removal.catch(() => undefined);
    });
    expect(ids(items())).toEqual(['i1', 'i2']);
  });
});
