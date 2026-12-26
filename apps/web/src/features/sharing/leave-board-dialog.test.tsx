import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { BoardPage } from '../board/board-page';
import { BoardsPage } from '../boards/boards-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/boards',
  useSearchParams: () => new URLSearchParams(),
}));
const api = vi.mocked(apiFetch);

const user = {
  id: 'u1',
  email: 'camille@example.com',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};
const shared = {
  id: 'b1',
  title: 'Accounts',
  description: null,
  color: 'TURQUOISE',
  createdAt: '2026-12-01T10:00:00.000Z',
  role: 'EDITOR',
  shared: true,
};

let left: boolean;
let leaving: () => Promise<unknown>;

beforeEach(() => {
  replace.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
  left = false;
  leaving = () => Promise.resolve();
  api.mockReset();
  api.mockImplementation((path: string, init?: { method?: string }) => {
    if (init?.method === 'DELETE') {
      left = true;
      return leaving();
    }
    if (path === '/auth/me') return Promise.resolve(user);
    if (path === '/boards') return Promise.resolve(left ? [] : [shared]);
    if (path === '/boards/b1')
      return left
        ? Promise.reject(new ApiError(404, undefined))
        : Promise.resolve({ ...shared, lists: [] });
    return Promise.resolve([]);
  });
});

async function leave() {
  fireEvent.keyDown(
    await screen.findByRole('button', { name: 'Actions for board Accounts' }),
    { key: 'Enter' },
  );
  const items = screen.getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).toEqual([
    'Edit…',
    'Leave the board',
  ]);
  fireEvent.click(items[1]!);
  fireEvent.click(
    within(
      screen.getByRole('alertdialog', { name: 'Leave the board?' }),
    ).getByRole('button', { name: 'Leave' }),
  );
}

describe('leaving a shared board', () => {
  it('leaves from its tile', async () => {
    renderIntl(<BoardsPage />);
    await leave();
    expect(await screen.findByText('Create your first board')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(api).toHaveBeenCalledWith('/boards/b1/members/u1', {
      method: 'DELETE',
    });
  });

  it('leaves from its page, without “not found” on the way', async () => {
    renderIntl(<BoardPage id="b1" />);
    await leave();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
    expect(screen.queryByText('Board not found')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Accounts' })).toBeTruthy();
  });

  it('counts a board already gone as left', async () => {
    leaving = () => Promise.reject(new ApiError(404, undefined));
    renderIntl(<BoardPage id="b1" />);
    await leave();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
  });

  it('stays open when it fails, and offers to retry', async () => {
    leaving = () => {
      left = false;
      return Promise.reject(new TypeError('Failed to fetch'));
    };
    renderIntl(<BoardPage id="b1" />);
    await leave();
    expect(
      await screen.findByText('You couldn’t leave the board.'),
    ).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    leaving = () => Promise.resolve();
    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
  });
});
