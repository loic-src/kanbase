import type { Board, User } from '@kanbase/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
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

function render(path = '/boards', list: Board[] = boards) {
  pathname = path;
  api.mockImplementation((url: string) =>
    url === '/boards'
      ? Promise.resolve(list)
      : new Promise(() => {
          // Nothing else is asked.
        }),
  );
  return renderIntl(
    <SidebarPanel user={camille} closeButton={<button>Replier</button>} />,
  );
}

const boardLinks = async () =>
  within(await screen.findByRole('list', { name: 'Tableaux' })).findAllByRole(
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
    const home = screen.getByRole('link', { name: /^Mes tableaux/ });
    expect(home.getAttribute('href')).toBe('/boards');
    await waitFor(() => expect(home.textContent).toContain('3'));
    expect(home.getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('button', { name: 'Replier' })).toBeTruthy();
  });

  it('marks « Mes tableaux » as the page shown on the boards', () => {
    render('/boards');
    expect(
      screen
        .getByRole('link', { name: /^Mes tableaux/ })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('lists the boards in the order of « Mes tableaux », the open one marked', async () => {
    render('/boards/b2');
    const links = await boardLinks();
    expect(links.map((link) => link.textContent)).toEqual([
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
  });

  it('follows the order chosen on « Mes tableaux »', async () => {
    localStorage.setItem(BOARD_SORT_KEY, 'name');
    render();
    expect((await boardLinks()).map((link) => link.textContent)).toEqual([
      'Appli de réservation',
      'Comptabilité 2026',
      'Site du studio photo',
    ]);
    localStorage.setItem(BOARD_SORT_KEY, 'oldest');
    window.dispatchEvent(new Event('storage'));
    await waitFor(async () =>
      expect((await boardLinks()).map((link) => link.textContent)).toEqual([
        'Site du studio photo',
        'Comptabilité 2026',
        'Appli de réservation',
      ]),
    );
  });

  it('draws each board with its colour', async () => {
    render();
    const [, comptabilite] = await boardLinks();
    expect(comptabilite!.getAttribute('style')).toContain('var(--board-');
  });

  it('searches the titles, case and accents ignored', async () => {
    render();
    await boardLinks();
    fireEvent.click(
      screen.getByRole('button', { name: 'Rechercher un tableau' }),
    );
    const field = screen.getByRole('searchbox', {
      name: 'Rechercher un tableau',
    });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: 'COMPTA' } });
    expect((await boardLinks()).map((link) => link.textContent)).toEqual([
      'Comptabilité 2026',
    ]);
    fireEvent.change(field, { target: { value: 'zzz' } });
    expect(screen.getByText('Aucun tableau')).toBeTruthy();
  });

  it('marks the text searched in the titles found, as « Mes tableaux » does', async () => {
    render();
    await boardLinks();
    fireEvent.click(
      screen.getByRole('button', { name: 'Rechercher un tableau' }),
    );
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'compta' },
    });
    const [found] = await boardLinks();
    expect(found!.querySelector('mark')?.textContent).toBe('Compta');
    expect(found!.textContent).toBe('Comptabilité 2026');

    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('mark')).toBeNull());
  });

  it('closes the search with Escape, the boards all back', async () => {
    render();
    await boardLinks();
    const open = screen.getByRole('button', { name: 'Rechercher un tableau' });
    fireEvent.click(open);
    const field = screen.getByRole('searchbox');
    fireEvent.change(field, { target: { value: 'compta' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(await boardLinks()).toHaveLength(3);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Rechercher un tableau' }),
    );
  });

  it('closes the search with its ✕, even empty', async () => {
    render();
    await boardLinks();
    fireEvent.click(
      screen.getByRole('button', { name: 'Rechercher un tableau' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Effacer la recherche' }),
    );
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Rechercher un tableau' }),
    );
  });

  it('opens the « Nouveau tableau » dialog', async () => {
    render();
    fireEvent.click(screen.getByRole('button', { name: 'Nouveau tableau' }));
    expect(
      await screen.findByRole('dialog', { name: 'Nouveau tableau' }),
    ).toBeTruthy();
  });

  it('opens the account menu from the account button', async () => {
    render();
    const account = screen.getByRole('button', {
      name: 'Compte de Camille Martin',
    });
    expect(account.textContent).toContain('Camille Martin');
    fireEvent.keyDown(account, { key: 'Enter' });
    expect(await screen.findByRole('menu')).toBeTruthy();
    expect(screen.getByText('camille@exemple.fr')).toBeTruthy();
  });
});
