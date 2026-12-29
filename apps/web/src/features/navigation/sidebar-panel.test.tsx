import type { Board, DueCard, User } from '@kanbase/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { dueDateFromDay, dueDayOf } from '../board/due-date';
import { BOARD_SORT_KEY } from '../boards/use-board-sort';
import { SidebarPanel } from './sidebar-panel';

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

/** A card due `days` from today. */
const due = (days: number): DueCard => ({
  id: `c${days}`,
  title: 'Send the quote',
  priority: null,
  dueDate: dueDateFromDay(
    dueDayOf(new Date(Date.now() + days * 86_400_000), 'Europe/Paris'),
  ),
  list: { title: 'To do', board: boards[0]! },
});

function render(
  path = '/boards',
  list: Board[] = boards,
  dueCards: DueCard[] = [],
) {
  pathname = path;
  api.mockImplementation((url: string) => {
    if (url === '/boards') return Promise.resolve(list);
    if (url === '/cards/due') return Promise.resolve(dueCards);
    return new Promise(() => {
      // Nothing else is asked.
    });
  });
  return renderIntl(
    <SidebarPanel user={camille} closeButton={<button>Collapse</button>} />,
  );
}

const boardLinks = async () =>
  within(await screen.findByRole('list', { name: 'Boards' })).findAllByRole(
    'link',
  );

beforeEach(() => {
  api.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
});

describe('SidebarPanel', () => {
  it('links home to the boards, with their count', async () => {
    render('/boards/b2');
    expect(
      screen.getByRole('link', { name: 'Kanbase' }).getAttribute('href'),
    ).toBe('/boards');
    const home = screen.getByRole('link', { name: /^My boards/ });
    expect(home.getAttribute('href')).toBe('/boards');
    await waitFor(() => expect(home.textContent).toContain('3'));
    expect(home.getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('button', { name: 'Collapse' })).toBeTruthy();
  });

  it('marks “My boards” as the page shown on the boards', () => {
    render('/boards');
    expect(
      screen
        .getByRole('link', { name: /^My boards/ })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('links to the cards due soon, counting those overdue and due today', async () => {
    render('/due', boards, [due(-2), due(0), due(1)]);
    const link = await screen.findByRole('link', { name: /^Due soon\s*2$/ });
    expect(link.getAttribute('href')).toBe('/due');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('shows no count when nothing is overdue or due today', async () => {
    render('/boards', boards, [due(1)]);
    await boardLinks();
    expect(screen.getByRole('link', { name: 'Due soon' })).toBeTruthy();
  });

  it('lists the boards in the order of “My boards”, the open one marked', async () => {
    render('/boards/b2');
    const links = await boardLinks();
    expect(links.map((link) => link.textContent)).toEqual([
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
  });

  it('follows the order chosen on “My boards”', async () => {
    localStorage.setItem(BOARD_SORT_KEY, 'name');
    render();
    expect((await boardLinks()).map((link) => link.textContent)).toEqual([
      'Accounts 2026',
      'Booking app',
      'Photo studio website',
    ]);
    localStorage.setItem(BOARD_SORT_KEY, 'oldest');
    window.dispatchEvent(new Event('storage'));
    await waitFor(async () =>
      expect((await boardLinks()).map((link) => link.textContent)).toEqual([
        'Photo studio website',
        'Accounts 2026',
        'Booking app',
      ]),
    );
  });

  const member = (user: User) => ({ ...user, role: 'EDITOR' as const });

  it('marks the shared boards', async () => {
    render('/boards', [
      { ...boards[0]!, members: [camille, camille].map(member) },
      { ...boards[1]!, members: [member(camille)] },
    ]);
    const names = (await boardLinks()).map((link) => link.textContent);
    expect(names).toEqual(['Accounts 2026Shared', 'Photo studio website']);
  });

  it('marks each board with a dot in its color', async () => {
    render();
    const [, accounts] = await boardLinks();
    const dot = accounts!.querySelector<HTMLElement>('[aria-hidden] > span');
    expect(dot?.style.backgroundColor).toBe('var(--board-3)');
  });

  it('searches the titles, case and accents ignored', async () => {
    render();
    await boardLinks();
    fireEvent.click(screen.getByRole('button', { name: 'Search for a board' }));
    const field = screen.getByRole('searchbox', {
      name: 'Search for a board',
    });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: 'ACCOUNTS' } });
    expect((await boardLinks()).map((link) => link.textContent)).toEqual([
      'Accounts 2026',
    ]);
    fireEvent.change(field, { target: { value: 'zzz' } });
    expect(screen.getByText('No board')).toBeTruthy();
  });

  it('marks the text searched in the titles found, as “My boards” does', async () => {
    render();
    await boardLinks();
    fireEvent.click(screen.getByRole('button', { name: 'Search for a board' }));
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'accounts' },
    });
    const [found] = await boardLinks();
    expect(found!.querySelector('mark')?.textContent).toBe('Accounts');
    expect(found!.textContent).toBe('Accounts 2026');

    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('mark')).toBeNull());
  });

  it('closes the search with Escape, the boards all back', async () => {
    render();
    await boardLinks();
    const open = screen.getByRole('button', { name: 'Search for a board' });
    fireEvent.click(open);
    const field = screen.getByRole('searchbox');
    fireEvent.change(field, { target: { value: 'accounts' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(await boardLinks()).toHaveLength(3);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Search for a board' }),
    );
  });

  it('closes the search with its ✕, even empty', async () => {
    render();
    await boardLinks();
    fireEvent.click(screen.getByRole('button', { name: 'Search for a board' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Search for a board' }),
    );
  });

  it('opens the “New board” dialog', async () => {
    render();
    fireEvent.click(screen.getByRole('button', { name: 'New board' }));
    expect(
      await screen.findByRole('dialog', { name: 'New board' }),
    ).toBeTruthy();
  });

  it('opens the account menu from the account button', async () => {
    render();
    const account = screen.getByRole('button', {
      name: 'Account of Camille Martin',
    });
    expect(account.textContent).toContain('Camille Martin');
    fireEvent.keyDown(account, { key: 'Enter' });
    expect(await screen.findByRole('menu')).toBeTruthy();
  });
});
