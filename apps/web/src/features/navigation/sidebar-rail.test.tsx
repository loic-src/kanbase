import type { Board, User } from '@kanbase/shared';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { BOARDS_KEY } from '../boards/queries';
import { BOARD_SORT_KEY } from '../boards/use-board-sort';
import { SidebarRail } from './sidebar-rail';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
let pathname = '/boards';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
const api = vi.mocked(apiFetch);

const camille: User = {
  id: 'u1',
  email: 'camille@example.com',
  emailVerified: true,
  pendingEmail: null,
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};
const board = (
  id: string,
  title: string,
  createdAt: string,
  color: Board['color'] = 'TURQUOISE',
): Board => ({ id, title, description: null, color, createdAt });

const boards = [
  board('b1', 'Accounts 2026', '2026-11-12T10:00:00.000Z', 'ORANGE'),
  board('b2', 'Photo studio website', '2026-11-04T10:00:00.000Z'),
  board('b3', 'Booking app', '2026-11-20T10:00:00.000Z'),
];

let list: Board[] = boards;

function render(path = '/boards') {
  pathname = path;
  api.mockImplementation((url: string) =>
    url === '/boards'
      ? Promise.resolve(list)
      : new Promise(() => {
          // Nothing else is asked.
        }),
  );
  return renderIntl(
    <SidebarRail
      user={camille}
      expandButton={<button aria-label="Expand the sidebar">»</button>}
    />,
  );
}

const badges = async () =>
  within(await screen.findByRole('list', { name: 'Boards' })).findAllByRole(
    'link',
  );

beforeEach(() => {
  api.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
  list = boards;
});

describe('SidebarRail', () => {
  it('links the logo and “My boards” home, the expand button between', () => {
    render('/boards/b2');
    expect(
      screen.getByRole('link', { name: 'Kanbase' }).getAttribute('href'),
    ).toBe('/boards');
    const home = screen.getByRole('link', { name: 'My boards' });
    expect(home.getAttribute('href')).toBe('/boards');
    expect(home.getAttribute('aria-current')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Expand the sidebar' }),
    ).toBeTruthy();
  });

  it('marks “My boards” as the page shown on the boards', () => {
    render('/boards');
    expect(
      screen
        .getByRole('link', { name: 'My boards' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('links to the cards due soon', () => {
    render('/due');
    const link = screen.getByRole('link', { name: 'Due soon' });
    expect(link.getAttribute('href')).toBe('/due');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('shows one badge per board, in the order of “My boards”, the open one marked', async () => {
    render('/boards/b2');
    const links = await badges();
    expect(links.map((link) => link.textContent)).toEqual(['BA', 'AC', 'PS']);
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Booking app',
      'Accounts 2026',
      'Photo studio website',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/boards/b3',
      '/boards/b1',
      '/boards/b2',
    ]);
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
    ]);
    expect(links[1]!.getAttribute('style')).toContain('var(--board-');
  });

  it('follows the order chosen on “My boards”', async () => {
    localStorage.setItem(BOARD_SORT_KEY, 'oldest');
    render();
    expect((await badges()).map((link) => link.textContent)).toEqual([
      'PS',
      'AC',
      'BA',
    ]);
  });

  it('names two look-alike badges by their full titles', async () => {
    list = [
      board('c1', 'Meeting minutes', '2026-11-01T10:00:00.000Z'),
      board('c2', 'Meeting minutes 2', '2026-11-02T10:00:00.000Z'),
    ];
    render();
    await badges();
    expect(
      screen.getByRole('link', { name: 'Meeting minutes' }).textContent,
    ).toBe('MM');
    expect(
      screen.getByRole('link', { name: 'Meeting minutes 2' }).textContent,
    ).toBe('MM');
  });

  it('shows a board’s title in a tooltip when its badge takes the focus', async () => {
    render();
    const [first] = await badges();
    act(() => {
      first!.focus();
    });
    expect((await screen.findAllByText('Booking app'))[0]).toBeTruthy();
  });

  it('opens the “New board” dialog from “+”', async () => {
    render();
    fireEvent.click(screen.getByRole('button', { name: 'New board' }));
    expect(
      await screen.findByRole('dialog', { name: 'New board' }),
    ).toBeTruthy();
  });

  it('opens the account menu from the avatar', async () => {
    render();
    const account = screen.getByRole('button', {
      name: 'Account of Camille Martin',
    });
    expect(account.textContent).toBe('CM');
    fireEvent.keyDown(account, { key: 'Enter' });
    expect(await screen.findByRole('menu')).toBeTruthy();
  });

  it('follows a board renamed', async () => {
    const { queryClient } = render();
    await badges();
    list = boards.map((b) =>
      b.id === 'b1' ? { ...b, title: 'Family budget' } : b,
    );
    await act(() => queryClient.invalidateQueries({ queryKey: BOARDS_KEY }));
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Family budget' }).textContent,
      ).toBe('FB'),
    );
  });
});
