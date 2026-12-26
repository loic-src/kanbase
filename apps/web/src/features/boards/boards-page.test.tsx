import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { BoardsPage } from './boards-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
const api = vi.mocked(apiFetch);

const user = {
  id: 'u1',
  email: 'camille@example.com',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};
const board = (id: string, title: string, createdAt: string) => ({
  id,
  title,
  description: null,
  createdAt,
});

/** Answers each path; an Error rejects. */
function answer(byPath: Record<string, unknown>) {
  api.mockImplementation((path: string) => {
    const value = byPath[path];
    if (value === undefined) return new Promise(() => {});
    return value instanceof Error
      ? Promise.reject(value)
      : Promise.resolve(value);
  });
}

beforeEach(() => {
  api.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
});

describe('BoardsPage', () => {
  it('shows nothing until the user is known', () => {
    answer({});
    renderIntl(<BoardsPage />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('lists the boards, newest first, with their count', async () => {
    answer({
      '/auth/me': user,
      '/boards': [
        board('b1', 'Older', '2026-11-01T10:00:00.000Z'),
        board('b2', 'Recent', '2026-12-01T10:00:00.000Z'),
      ],
    });
    renderIntl(<BoardsPage />);
    const heading = await screen.findByRole('heading', {
      name: 'My boards',
    });
    expect(heading.parentElement?.textContent).toContain('2');
    const titles = within(await screen.findByRole('list'))
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(titles).toEqual(['Recent', 'Older']);
    expect(screen.getByRole('button', { name: 'New board' })).toBeTruthy();
  });

  it('invites to create a first board', async () => {
    answer({ '/auth/me': user, '/boards': [] });
    renderIntl(<BoardsPage />);
    expect(
      await screen.findByRole('heading', {
        name: 'Create your first board',
      }),
    ).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'New board' })).toHaveLength(
      2,
    );
  });

  it('opens the new board dialog from the header and the empty state', async () => {
    answer({ '/auth/me': user, '/boards': [] });
    renderIntl(<BoardsPage />);
    await screen.findByRole('heading', { name: 'Create your first board' });
    for (const button of screen.getAllByRole('button', {
      name: 'New board',
    })) {
      fireEvent.click(button);
      expect(screen.getByRole('dialog', { name: 'New board' })).toBeTruthy();
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });

  it('keeps the focus on the page after creating the first board', async () => {
    let boards: unknown[] = [];
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (path === '/invitations') return Promise.resolve([]);
      if (init?.method === 'POST') {
        boards = [board('b1', 'Accounts', '2026-12-08T10:00:00.000Z')];
        return Promise.resolve(boards[0]);
      }
      return Promise.resolve(boards);
    });
    renderIntl(<BoardsPage />);
    await screen.findByRole('heading', { name: 'Create your first board' });
    const [header, empty] = screen.getAllByRole('button', {
      name: 'New board',
    });
    fireEvent.click(empty!);
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Accounts' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create board' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByRole('link', { name: 'Accounts' })).toBeTruthy();
    expect(document.activeElement).toBe(header);
  });

  describe('while it stays open', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const accounts = board('b1', 'Accounts', '2026-12-08T10:00:00.000Z');
    const launch = board('b2', 'Launch', '2026-12-09T10:00:00.000Z');

    it('drops a board lost meanwhile, within 30 seconds', async () => {
      answer({ '/auth/me': user, '/boards': [accounts, launch] });
      renderIntl(<BoardsPage />);
      await wait(100);
      expect(screen.getByRole('link', { name: 'Launch' })).toBeTruthy();
      answer({ '/auth/me': user, '/boards': [accounts] });
      await wait(30_000);
      expect(screen.queryByRole('link', { name: 'Launch' })).toBeNull();
      expect(screen.getByRole('link', { name: 'Accounts' })).toBeTruthy();
    });

    it('says nothing of a check that fails', async () => {
      answer({ '/auth/me': user, '/boards': [accounts] });
      renderIntl(<BoardsPage />);
      await wait(100);
      api.mockClear();
      answer({ '/auth/me': user, '/boards': new ApiError(500, undefined) });
      await wait(30_100);
      expect(api).toHaveBeenCalledWith('/boards', expect.anything());
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('link', { name: 'Accounts' })).toBeTruthy();
    });
  });

  it('explains a failure to load the boards', async () => {
    answer({ '/auth/me': user, '/boards': new TypeError('Failed to fetch') });
    renderIntl(<BoardsPage />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      "Can't reach Kanbase",
    );
  });

  it('shows nothing on a lost session, while going to sign in', async () => {
    answer({ '/auth/me': new ApiError(401, undefined) });
    renderIntl(<BoardsPage />);
    await Promise.resolve();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  describe('search and sort', () => {
    const three = [
      { ...board('b1', 'Studio website', '2026-12-01T10:00:00.000Z') },
      {
        ...board('b2', 'Accounts 2026', '2026-11-12T10:00:00.000Z'),
        description: 'Invoices and expenses.',
      },
      { ...board('b3', 'Workshop', '2026-10-01T10:00:00.000Z') },
    ];
    const tiles = () =>
      within(screen.getByRole('list'))
        .getAllByRole('link')
        .map((link) => link.textContent);
    const search = () =>
      screen.getByRole('searchbox', {
        name: 'Search boards',
      });

    async function ready() {
      answer({ '/auth/me': user, '/boards': three });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
    }

    it('offers a search and a sort as soon as there is a board', async () => {
      await ready();
      expect(search()).toBeTruthy();
      expect(screen.getByRole('button', { name: /Sort: Newest/ })).toBeTruthy();
    });

    it('offers neither before the first board', async () => {
      answer({ '/auth/me': user, '/boards': [] });
      renderIntl(<BoardsPage />);
      await screen.findByRole('heading', {
        name: 'Create your first board',
      });
      expect(screen.queryByRole('searchbox')).toBeNull();
      expect(screen.queryByRole('button', { name: /Sort:/ })).toBeNull();
    });

    it('filters as one types, counting the matches', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'invoices' } });
      expect(tiles()).toEqual(['Accounts 2026']);
      const heading = screen.getByRole('heading', { name: 'My boards' });
      expect(heading.parentElement?.textContent).toContain('1 of 3');
    });

    it('marks the text searched in the titles and descriptions shown', async () => {
      await ready();
      const marks = () =>
        [...document.querySelectorAll('mark')].map((mark) => mark.textContent);
      fireEvent.change(search(), { target: { value: 'INVOICE' } });
      expect(marks()).toEqual(['Invoice']);
      fireEvent.change(search(), { target: { value: 'accounts' } });
      expect(marks()).toEqual(['Accounts']);
      expect(tiles()).toEqual(['Accounts 2026']);
      fireEvent.change(search(), { target: { value: '' } });
      expect(marks()).toEqual([]);
    });

    it('clears the search from the field', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'accounts' } });
      fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
      expect((search() as HTMLInputElement).value).toBe('');
      expect(tiles()).toHaveLength(3);
      expect(document.activeElement).toBe(search());
    });

    it('says when nothing matches, and offers to clear', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'quote' } });
      expect(
        screen.getByRole('heading', {
          name: 'No board matches “quote”',
        }),
      ).toBeTruthy();
      expect(screen.queryByRole('list')).toBeNull();
      const [, inEmptyState] = screen.getAllByRole('button', {
        name: 'Clear search',
      });
      fireEvent.click(inEmptyState!);
      expect(tiles()).toHaveLength(3);
      expect(document.activeElement).toBe(search());
    });

    it('sorts by name and keeps the choice', async () => {
      await ready();
      expect(tiles()).toEqual(['Studio website', 'Accounts 2026', 'Workshop']);
      fireEvent.keyDown(screen.getByRole('button', { name: /Sort:/ }), {
        key: 'Enter',
      });
      fireEvent.click(
        screen.getByRole('menuitemradio', { name: 'Name (A → Z)' }),
      );
      expect(tiles()).toEqual(['Accounts 2026', 'Studio website', 'Workshop']);
      expect(
        screen.getByRole('button', { name: /Sort: Name \(A → Z\)/ }),
      ).toBeTruthy();
      expect(localStorage.getItem('kanbase-boards-sort')).toBe('name');
    });

    it('starts with the saved sort', async () => {
      localStorage.setItem('kanbase-boards-sort', 'oldest');
      await ready();
      expect(tiles()).toEqual(['Workshop', 'Accounts 2026', 'Studio website']);
    });
  });

  describe('board actions', () => {
    const accounts = {
      ...board('b1', 'Accounts 2026', '2026-11-12T10:00:00.000Z'),
      description: 'Invoices.',
    };
    const openActions = () =>
      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Actions for board Accounts 2026',
        }),
        { key: 'Enter' },
      );

    it('edits a board from its tile', async () => {
      answer({ '/auth/me': user, '/boards': [accounts] });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Edit…' }));
      const dialog = screen.getByRole('dialog', {
        name: 'Edit board',
      });
      expect(
        (within(dialog).getByLabelText('Title') as HTMLInputElement).value,
      ).toBe('Accounts 2026');
    });

    it('deletes a board from its tile, then the focus goes to New board', async () => {
      let boards: unknown[] = [accounts];
      api.mockImplementation((path: string, init?: { method?: string }) => {
        if (path === '/auth/me') return Promise.resolve(user);
        if (path === '/invitations') return Promise.resolve([]);
        if (init?.method === 'DELETE') {
          boards = [];
          return Promise.resolve(undefined);
        }
        return Promise.resolve(boards);
      });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Delete board',
        }),
      );

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await screen.findByRole('heading', {
        name: 'Create your first board',
      });
      const [header] = screen.getAllByRole('button', {
        name: 'New board',
      });
      await waitFor(() => expect(document.activeElement).toBe(header));
    });
  });
});
