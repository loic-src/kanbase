import type { BoardDetail } from '@kanbase/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { useBoard } from '../board/queries';
import { AssigneeSelect } from './assignee-select';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const person = (id: string, firstName: string, role: 'OWNER' | 'EDITOR') => ({
  id,
  firstName,
  lastName: '',
  email: `${firstName.toLowerCase()}@example.com`,
  role,
});
const ada = person('a1', 'Ada', 'OWNER');
const grace = person('b2', 'Grace', 'EDITOR');

const board = (assigneeIds: string[], members = [ada, grace]): BoardDetail => ({
  id: 'b1',
  title: 'Launch',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-12-01T10:00:00.000Z',
  role: 'EDITOR',
  members,
  lists: [
    {
      id: 'l1',
      boardId: 'b1',
      title: 'To do',
      color: 'TURQUOISE',
      position: 1,
      cards: [
        {
          id: 'c1',
          listId: 'l1',
          title: 'Send the quote',
          description: null,
          priority: null,
          dueDate: null,
          position: 1,
          archived: false,
          assigneeIds,
          checklist: [],
        },
      ],
    },
  ],
});

/** Reads the board, as the page does. */
function Field() {
  const { data } = useBoard('b1');
  return data ? (
    <AssigneeSelect board={data} card={data.lists[0]!.cards[0]!} />
  ) : null;
}

/** Grace is signed in; the API never gives another board than the first. */
function show(shown: BoardDetail) {
  api.mockImplementation((_path, init) =>
    init?.method === 'PATCH' ? new Promise(() => {}) : Promise.resolve(shown),
  );
  return renderIntl(<Field />, 'en', { staleTime: Infinity }, (client) => {
    client.setQueryData(ME_KEY, grace);
    client.setQueryData(['boards', 'b1'], shown);
  });
}

const field = () => screen.getByRole('button', { name: /^Assigned to/ });
const open = () => fireEvent.keyDown(field(), { key: 'Enter' });
const option = (name: string) => screen.getByRole('menuitemcheckbox', { name });
const checked = (name: string) => option(name).getAttribute('aria-checked');
const sent = () =>
  api.mock.calls
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => init?.body);

beforeEach(() => {
  api.mockReset();
});

describe('AssigneeSelect', () => {
  it('offers the people on the board, oneself first', () => {
    show(board([ada.id]));
    open();
    expect(
      screen
        .getAllByRole('menuitemcheckbox')
        .map((item) => item.querySelector('.truncate')?.textContent),
    ).toEqual(['Me', 'Ada']);
    expect([checked('Me'), checked('Ada')]).toEqual(['false', 'true']);
  });

  it('adds someone at once, sends everyone and stays open', async () => {
    show(board([ada.id]));
    open();
    fireEvent.click(option('Me'));
    await waitFor(() => expect(checked('Me')).toBe('true'));
    expect(sent()).toEqual([{ assigneeIds: [ada.id, grace.id] }]);
  });

  it('takes someone off', async () => {
    show(board([ada.id, grace.id]));
    open();
    fireEvent.click(option('Ada'));
    await waitFor(() => expect(checked('Ada')).toBe('false'));
    expect(sent()).toEqual([{ assigneeIds: [grace.id] }]);
  });

  it('puts it back when it fails; Retry keeps who was assigned since', async () => {
    const { queryClient } = show(board([]));
    api.mockImplementation((_path, init) =>
      init?.method === 'PATCH'
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(board([ada.id])),
    );
    open();
    fireEvent.click(option('Me'));
    const retry = await screen.findByText('Retry');
    await waitFor(() => expect(checked('Me')).toBe('false'));
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], board([ada.id]));
    });
    fireEvent.click(retry);
    await waitFor(() =>
      expect(sent().at(-1)).toEqual({ assigneeIds: [ada.id, grace.id] }),
    );
  });

  it('is not there on a board of one’s own only', () => {
    show(board([ada.id], [ada]));
    expect(screen.queryByText('Assigned to')).toBeNull();
  });
});
