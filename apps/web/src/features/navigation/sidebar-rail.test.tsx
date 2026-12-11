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
  email: 'camille@exemple.fr',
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
  board('b1', 'Comptabilité 2026', '2026-11-12T10:00:00.000Z', 'ORANGE'),
  board('b2', 'Site du studio photo', '2026-11-04T10:00:00.000Z'),
  board('b3', 'Appli de réservation', '2026-11-20T10:00:00.000Z'),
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
      expandButton={<button aria-label="Déplier la barre latérale">»</button>}
    />,
  );
}

const badges = async () =>
  within(await screen.findByRole('list', { name: 'Tableaux' })).findAllByRole(
    'link',
  );

beforeEach(() => {
  api.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
  list = boards;
});

describe('SidebarRail', () => {
  it('links the logo and « Mes tableaux » home, the expand button between', () => {
    render('/boards/b2');
    expect(
      screen.getByRole('link', { name: 'Kanbase' }).getAttribute('href'),
    ).toBe('/boards');
    const home = screen.getByRole('link', { name: 'Mes tableaux' });
    expect(home.getAttribute('href')).toBe('/boards');
    expect(home.getAttribute('aria-current')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Déplier la barre latérale' }),
    ).toBeTruthy();
  });

  it('marks « Mes tableaux » as the page shown on the boards', () => {
    render('/boards');
    expect(
      screen
        .getByRole('link', { name: 'Mes tableaux' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('shows one badge per board, in the order of « Mes tableaux », the open one marked', async () => {
    render('/boards/b2');
    const links = await badges();
    expect(links.map((link) => link.textContent)).toEqual(['AR', 'CO', 'SS']);
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Appli de réservation',
      'Comptabilité 2026',
      'Site du studio photo',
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

  it('follows the order chosen on « Mes tableaux »', async () => {
    localStorage.setItem(BOARD_SORT_KEY, 'oldest');
    render();
    expect((await badges()).map((link) => link.textContent)).toEqual([
      'SS',
      'CO',
      'AR',
    ]);
  });

  it('names two look-alike badges by their full titles', async () => {
    list = [
      board('c1', 'Compte rendu', '2026-11-01T10:00:00.000Z'),
      board('c2', 'Compte rendu 2', '2026-11-02T10:00:00.000Z'),
    ];
    render();
    await badges();
    expect(screen.getByRole('link', { name: 'Compte rendu' }).textContent).toBe(
      'CR',
    );
    expect(
      screen.getByRole('link', { name: 'Compte rendu 2' }).textContent,
    ).toBe('CR');
  });

  it('shows a board’s title in a tooltip when its badge takes the focus', async () => {
    render();
    const [first] = await badges();
    act(() => {
      first!.focus();
    });
    expect(
      (await screen.findAllByText('Appli de réservation'))[0],
    ).toBeTruthy();
  });

  it('opens the « Nouveau tableau » dialog from « + »', async () => {
    render();
    fireEvent.click(screen.getByRole('button', { name: 'Nouveau tableau' }));
    expect(
      await screen.findByRole('dialog', { name: 'Nouveau tableau' }),
    ).toBeTruthy();
  });

  it('opens the account menu from the avatar', async () => {
    render();
    const account = screen.getByRole('button', {
      name: 'Compte de Camille Martin',
    });
    expect(account.textContent).toBe('CM');
    fireEvent.keyDown(account, { key: 'Enter' });
    expect(await screen.findByText('camille@exemple.fr')).toBeTruthy();
  });

  it('follows a board renamed', async () => {
    const { queryClient } = render();
    await badges();
    list = boards.map((b) =>
      b.id === 'b1' ? { ...b, title: 'Budget familial' } : b,
    );
    await act(() => queryClient.invalidateQueries({ queryKey: BOARDS_KEY }));
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Budget familial' }).textContent,
      ).toBe('BF'),
    );
  });
});
