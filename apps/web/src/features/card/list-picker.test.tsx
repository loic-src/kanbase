import type { BoardDetail } from '@kanbase/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ListPicker } from './list-picker';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const list = (id: string, title: string, boardId = 'b1') => ({
  id,
  boardId,
  title,
  position: 1,
  color: 'RED' as const,
  cards: [],
});
const board: BoardDetail = {
  id: 'b1',
  title: 'Studio website',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: [list('l1', 'To do'), list('l2', 'In progress'), list('l3', 'Done')],
} as BoardDetail;
const other = {
  id: 'b2',
  title: 'Accounts 2026',
  description: null,
  color: 'RED',
  createdAt: '2026-12-03T10:00:00.000Z',
  lists: [list('l8', 'To sort', 'b2'), list('l9', 'In progress', 'b2')],
};
const boards = [
  { ...board, lists: undefined },
  { ...other, lists: undefined },
  {
    id: 'b3',
    title: 'Durand wedding',
    description: null,
    color: 'BLUE',
    createdAt: '2026-12-05T10:00:00.000Z',
  },
];
const card = {
  id: 'c1',
  listId: 'l1',
  title: 'Send the quote',
  description: null,
  priority: null,
  dueDate: null,
  position: 1,
  archived: false,
};

/** Answers each request; a PATCH answers `patch`. */
function answer(patch: () => Promise<unknown> = () => Promise.resolve({})) {
  api.mockImplementation((path: string, init?: { method?: string }) => {
    if (init?.method === 'PATCH') return patch();
    if (path === '/boards') return Promise.resolve(boards);
    if (path === '/boards/b2') return Promise.resolve(other);
    return Promise.resolve(board);
  });
}

const stay = vi.fn();
const onLeaving = vi.fn(() => stay);

function open() {
  renderIntl(<ListPicker board={board} card={card} onLeaving={onLeaving} />);
  const button = screen.getByRole('button', { name: /^List/ });
  fireEvent.keyDown(button, { key: 'Enter' });
  return button;
}

const menu = () => screen.getByRole('menu');
const patches = () =>
  api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => {
  api.mockReset();
  onLeaving.mockClear();
  stay.mockReset();
  answer();
});

describe('ListPicker', () => {
  it('shows the card’s list', () => {
    renderIntl(<ListPicker board={board} card={card} onLeaving={onLeaving} />);
    expect(screen.getByRole('button', { name: /^List/ }).textContent).toContain(
      'To do',
    );
  });

  it('offers the board’s lists, the current one checked, then “Other board…”', () => {
    open();
    expect(
      screen.getAllByRole('menuitemradio').map((item) => item.textContent),
    ).toEqual(['To do', 'In progress', 'Done']);
    expect(
      screen
        .getByRole('menuitemradio', { name: 'To do' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(
      screen.getByRole('menuitem', { name: 'Other board…' }),
    ).toBeDefined();
  });

  it('moves the card to the bottom of another list of the board', async () => {
    open();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'In progress' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { listId: 'l2' },
      }),
    );
    expect(onLeaving).not.toHaveBeenCalled();
  });

  it('sends nothing for the current list', () => {
    open();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'To do' }));
    expect(patches()).toHaveLength(0);
  });

  it('lists the other boards, newest first, with a search', async () => {
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Other board…' }));
    const search = await screen.findByRole('searchbox', {
      name: 'Search for a board',
    });
    await waitFor(() => expect(document.activeElement).toBe(search));
    await waitFor(() =>
      expect(
        within(menu())
          .getAllByRole('menuitem')
          .slice(1)
          .map((item) => item.textContent),
      ).toEqual(['Durand wedding', 'Accounts 2026']),
    );
    fireEvent.change(search, { target: { value: 'accounts' } });
    expect(
      within(menu())
        .getAllByRole('menuitem')
        .slice(1)
        .map((item) => item.textContent),
    ).toEqual(['Accounts 2026']);
  });

  it('shows a board’s lists, and goes back to the boards', async () => {
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Other board…' }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Accounts 2026' }),
    );
    await screen.findByRole('menuitem', { name: 'To sort' });
    expect(api).toHaveBeenCalledWith('/boards/b2', expect.anything());
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Back to the boards' }),
    );
    await screen.findByRole('searchbox', { name: 'Search for a board' });
  });

  it('moves the card to another board, and says so', async () => {
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Other board…' }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Accounts 2026' }),
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'In progress' }),
    );
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/c1', {
        method: 'PATCH',
        body: { listId: 'l9' },
      }),
    );
    expect(onLeaving).toHaveBeenCalledTimes(1);
    await screen.findByText('Card moved to Accounts 2026 · In progress');
  });

  it('says the card stays when its move to another board fails', async () => {
    answer(() => Promise.reject(new TypeError('Failed to fetch')));
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Other board…' }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Accounts 2026' }),
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'In progress' }),
    );
    await screen.findByText('The card couldn’t be moved.');
    expect(onLeaving).toHaveBeenCalledTimes(1);
    expect(stay).toHaveBeenCalledTimes(1);
  });

  it('says so in a toast when the network fails', async () => {
    answer(() => Promise.reject(new TypeError('Failed to fetch')));
    open();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }));
    await screen.findByText('The card couldn’t be moved.');
  });
});
