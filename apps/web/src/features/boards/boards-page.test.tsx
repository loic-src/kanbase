import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  email: 'camille@exemple.fr',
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
        board('b1', 'Ancien', '2026-11-01T10:00:00.000Z'),
        board('b2', 'Récent', '2026-12-01T10:00:00.000Z'),
      ],
    });
    renderIntl(<BoardsPage />);
    const heading = await screen.findByRole('heading', {
      name: 'Mes tableaux',
    });
    expect(heading.parentElement?.textContent).toContain('2');
    const titles = within(await screen.findByRole('list'))
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(titles).toEqual(['Récent', 'Ancien']);
    expect(
      screen.getByRole('button', { name: 'Nouveau tableau' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Compte de Camille Martin' }),
    ).toBeTruthy();
  });

  it('invites to create a first board', async () => {
    answer({ '/auth/me': user, '/boards': [] });
    renderIntl(<BoardsPage />);
    expect(
      await screen.findByRole('heading', {
        name: 'Créez votre premier tableau',
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'Nouveau tableau' }),
    ).toHaveLength(2);
  });

  it('opens the new board dialog from the header and the empty state', async () => {
    answer({ '/auth/me': user, '/boards': [] });
    renderIntl(<BoardsPage />);
    await screen.findByRole('heading', { name: 'Créez votre premier tableau' });
    for (const button of screen.getAllByRole('button', {
      name: 'Nouveau tableau',
    })) {
      fireEvent.click(button);
      expect(
        screen.getByRole('dialog', { name: 'Nouveau tableau' }),
      ).toBeTruthy();
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });

  it('keeps the focus on the page after creating the first board', async () => {
    let boards: unknown[] = [];
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'POST') {
        boards = [board('b1', 'Compta', '2026-12-08T10:00:00.000Z')];
        return Promise.resolve(boards[0]);
      }
      return Promise.resolve(boards);
    });
    renderIntl(<BoardsPage />);
    await screen.findByRole('heading', { name: 'Créez votre premier tableau' });
    const [header, empty] = screen.getAllByRole('button', {
      name: 'Nouveau tableau',
    });
    fireEvent.click(empty!);
    fireEvent.change(screen.getByLabelText('Titre'), {
      target: { value: 'Compta' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le tableau' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByRole('link', { name: 'Compta' })).toBeTruthy();
    expect(document.activeElement).toBe(header);
  });

  it('explains a failure to load the boards', async () => {
    answer({ '/auth/me': user, '/boards': new TypeError('Failed to fetch') });
    renderIntl(<BoardsPage />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de joindre Kanbase',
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
      { ...board('b1', 'Site du studio', '2026-12-01T10:00:00.000Z') },
      {
        ...board('b2', 'Comptabilité 2026', '2026-11-12T10:00:00.000Z'),
        description: 'Factures et notes de frais.',
      },
      { ...board('b3', 'Atelier', '2026-10-01T10:00:00.000Z') },
    ];
    const tiles = () =>
      within(screen.getByRole('list'))
        .getAllByRole('link')
        .map((link) => link.textContent);
    const search = () =>
      screen.getByRole('searchbox', {
        name: 'Rechercher un tableau',
      });

    async function ready() {
      answer({ '/auth/me': user, '/boards': three });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
    }

    it('offers a search and a sort as soon as there is a board', async () => {
      await ready();
      expect(search()).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Trier : Plus récents/ }),
      ).toBeTruthy();
    });

    it('offers neither before the first board', async () => {
      answer({ '/auth/me': user, '/boards': [] });
      renderIntl(<BoardsPage />);
      await screen.findByRole('heading', {
        name: 'Créez votre premier tableau',
      });
      expect(screen.queryByRole('searchbox')).toBeNull();
      expect(screen.queryByRole('button', { name: /Trier/ })).toBeNull();
    });

    it('filters as one types, counting the matches', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'factures' } });
      expect(tiles()).toEqual(['Comptabilité 2026']);
      const heading = screen.getByRole('heading', { name: 'Mes tableaux' });
      expect(heading.parentElement?.textContent).toContain('1 sur 3');
    });

    it('marks the text searched in the titles and descriptions shown', async () => {
      await ready();
      const marks = () =>
        [...document.querySelectorAll('mark')].map((mark) => mark.textContent);
      fireEvent.change(search(), { target: { value: 'FACTURE' } });
      expect(marks()).toEqual(['Facture']);
      fireEvent.change(search(), { target: { value: 'compta' } });
      expect(marks()).toEqual(['Compta']);
      expect(tiles()).toEqual(['Comptabilité 2026']);
      fireEvent.change(search(), { target: { value: '' } });
      expect(marks()).toEqual([]);
    });

    it('clears the search from the field', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'compta' } });
      fireEvent.click(
        screen.getByRole('button', { name: 'Effacer la recherche' }),
      );
      expect((search() as HTMLInputElement).value).toBe('');
      expect(tiles()).toHaveLength(3);
      expect(document.activeElement).toBe(search());
    });

    it('says when nothing matches, and offers to clear', async () => {
      await ready();
      fireEvent.change(search(), { target: { value: 'devis' } });
      expect(
        screen.getByRole('heading', {
          name: 'Aucun tableau ne correspond à «\u00a0devis\u00a0»',
        }),
      ).toBeTruthy();
      expect(screen.queryByRole('list')).toBeNull();
      const [, inEmptyState] = screen.getAllByRole('button', {
        name: 'Effacer la recherche',
      });
      fireEvent.click(inEmptyState!);
      expect(tiles()).toHaveLength(3);
      expect(document.activeElement).toBe(search());
    });

    it('sorts by name and keeps the choice', async () => {
      await ready();
      expect(tiles()).toEqual([
        'Site du studio',
        'Comptabilité 2026',
        'Atelier',
      ]);
      fireEvent.keyDown(screen.getByRole('button', { name: /Trier/ }), {
        key: 'Enter',
      });
      fireEvent.click(
        screen.getByRole('menuitemradio', { name: 'Nom (A → Z)' }),
      );
      expect(tiles()).toEqual([
        'Atelier',
        'Comptabilité 2026',
        'Site du studio',
      ]);
      expect(
        screen.getByRole('button', { name: /Trier : Nom \(A → Z\)/ }),
      ).toBeTruthy();
      expect(localStorage.getItem('kanbase-boards-sort')).toBe('name');
    });

    it('starts with the saved sort', async () => {
      localStorage.setItem('kanbase-boards-sort', 'oldest');
      await ready();
      expect(tiles()).toEqual([
        'Atelier',
        'Comptabilité 2026',
        'Site du studio',
      ]);
    });
  });

  describe('board actions', () => {
    const compta = {
      ...board('b1', 'Comptabilité 2026', '2026-11-12T10:00:00.000Z'),
      description: 'Factures.',
    };
    const openActions = () =>
      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Actions du tableau Comptabilité 2026',
        }),
        { key: 'Enter' },
      );

    it('edits a board from its tile', async () => {
      answer({ '/auth/me': user, '/boards': [compta] });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Modifier…' }));
      const dialog = screen.getByRole('dialog', {
        name: 'Modifier le tableau',
      });
      expect(
        (within(dialog).getByLabelText('Titre') as HTMLInputElement).value,
      ).toBe('Comptabilité 2026');
    });

    it('deletes a board from its tile, then the focus goes to Nouveau tableau', async () => {
      let boards: unknown[] = [compta];
      api.mockImplementation((path: string, init?: { method?: string }) => {
        if (path === '/auth/me') return Promise.resolve(user);
        if (init?.method === 'DELETE') {
          boards = [];
          return Promise.resolve(undefined);
        }
        return Promise.resolve(boards);
      });
      renderIntl(<BoardsPage />);
      await screen.findByRole('list');
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Supprimer le tableau',
        }),
      );

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await screen.findByRole('heading', {
        name: 'Créez votre premier tableau',
      });
      const [header] = screen.getAllByRole('button', {
        name: 'Nouveau tableau',
      });
      await waitFor(() => expect(document.activeElement).toBe(header));
    });
  });
});
