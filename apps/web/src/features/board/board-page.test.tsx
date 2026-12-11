import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { Priority } from '@kanbase/shared';
import { onlineManager } from '@tanstack/react-query';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { stubMatchMedia } from '../../test/match-media';
import { BoardPage } from './board-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
const replace = vi.fn();
const refresh = vi.fn();
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
  usePathname: () => '/boards/b1',
  useSearchParams: () => new URLSearchParams(search),
}));
const api = vi.mocked(apiFetch);
// The card's address goes through the native History API (useOpenCard).
let push: MockInstance;
let replaceState: MockInstance;
let back: MockInstance;

const user = {
  id: 'u1',
  email: 'camille@exemple.fr',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};

let n = 0;
const card = (
  listId: string,
  title: string,
  extra: { priority?: Priority | null; archived?: boolean } = {},
) => ({
  id: `c${++n}`,
  listId,
  title,
  description: null,
  priority: extra.priority ?? null,
  dueDate: null,
  position: n,
  archived: extra.archived ?? false,
  checklist: [],
});
const list = (id: string, title: string, cards: unknown[]) => ({
  id,
  boardId: 'b1',
  title,
  position: Number(id.slice(1)),
  color: 'TURQUOISE',
  cards,
});

const board = {
  id: 'b1',
  title: 'Site du studio',
  description: 'Galerie, tarifs, contact.',
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: [
    list('l1', 'À faire', [
      card('l1', 'Envoyer le devis', { priority: 'HIGH' }),
      card('l1', 'Choisir l’hébergeur', { priority: 'LOW' }),
      card('l1', 'Ancienne idée', { archived: true }),
    ]),
    list('l2', 'En cours', [card('l2', 'Maquette de la galerie')]),
    list('l3', 'Terminé', []),
  ],
};

/** Answers each path; an Error rejects; an absent path never answers. */
function answer(byPath: Record<string, unknown>) {
  api.mockImplementation((path: string, init?: { method?: string }) => {
    const key = `${init?.method ?? 'GET'} ${path}`;
    const value = key in byPath ? byPath[key] : byPath[path];
    if (value === undefined) return new Promise(() => {});
    return value instanceof Error
      ? Promise.reject(value)
      : Promise.resolve(value);
  });
}

const listRegion = (name: string) => screen.getByRole('region', { name });
const cardTitles = (name: string) =>
  within(listRegion(name))
    .queryAllByRole('listitem')
    .map((item) => item.firstChild?.textContent);
const count = (name: string) =>
  within(listRegion(name)).getByRole('heading').parentElement?.textContent;

async function showBoard() {
  answer({ '/auth/me': user, '/boards/b1': board });
  const rendered = renderIntl(<BoardPage id="b1" />);
  await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
  return rendered;
}

beforeEach(() => {
  api.mockReset();
  replace.mockReset();
  refresh.mockReset();
  push = vi.spyOn(window.history, 'pushState').mockImplementation(() => {});
  replaceState = vi
    .spyOn(window.history, 'replaceState')
    .mockImplementation(() => {});
  back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
  search = '';
  stubMatchMedia(false);
});

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('BoardPage', () => {
  it('shows nothing until the user is known', () => {
    answer({ '/boards/b1': board });
    renderIntl(<BoardPage id="b1" />);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('shows the board: title, description, lists in order', async () => {
    await showBoard();
    // « Mes tableaux » is in the sidebar (AppShell), no more above the title.
    expect(screen.queryByRole('link', { name: 'Mes tableaux' })).toBeNull();
    // Plain text: it is edited with « Modifier… » only.
    expect(screen.getByText('Galerie, tarifs, contact.').tagName).toBe('P');
    expect(
      screen.queryByRole('button', { name: 'Galerie, tarifs, contact.' }),
    ).toBeNull();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['À faire', 'En cours', 'Terminé']);
  });

  it('renews the tab title (server metadata) once the board is renamed', async () => {
    const { queryClient } = await showBoard();
    expect(refresh).not.toHaveBeenCalled();
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        title: 'Site Lumière',
      });
    });
    await screen.findByRole('heading', { level: 1, name: 'Site Lumière' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('shows nothing in place of a missing description', async () => {
    answer({ '/auth/me': user, '/boards/b1': { ...board, description: null } });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    expect(screen.queryByText(/description/i)).toBeNull();
  });

  it('hides archived cards and does not count them', async () => {
    await showBoard();
    expect(cardTitles('À faire')).toEqual([
      'Envoyer le devis',
      'Choisir l’hébergeur',
    ]);
    expect(count('À faire')).toContain('2 cartes');
  });

  it('marks the text searched in the titles of the cards shown', async () => {
    await showBoard();
    const filter = screen.getByRole('searchbox', {
      name: 'Filtrer les cartes',
    });
    fireEvent.change(filter, { target: { value: 'DEVIS' } });
    const marks = () =>
      [...document.querySelectorAll('mark')].map((mark) => mark.textContent);
    expect(marks()).toEqual(['devis']);
    expect(cardTitles('À faire')).toEqual(['Envoyer le devis']);

    fireEvent.keyDown(filter, { key: 'Escape' });
    expect(marks()).toEqual([]);
  });

  it('filters the cards by text, counts follow, Escape brings them back', async () => {
    await showBoard();
    const filter = screen.getByRole('searchbox', {
      name: 'Filtrer les cartes',
    });
    fireEvent.change(filter, { target: { value: 'devis' } });
    expect(cardTitles('À faire')).toEqual(['Envoyer le devis']);
    expect(count('À faire')).toContain('1 carte');
    expect(cardTitles('En cours')).toEqual([]);
    expect(count('En cours')).toContain('0 carte');

    fireEvent.change(filter, { target: { value: 'zzz' } });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);

    fireEvent.keyDown(filter, { key: 'Escape' });
    expect(cardTitles('À faire')).toHaveLength(2);
    expect(cardTitles('En cours')).toHaveLength(1);
  });

  it('filters the cards by priority', async () => {
    await showBoard();
    const priority = screen.getByRole('group', { name: 'Priorité' });
    fireEvent.click(within(priority).getByRole('button', { name: 'Haute' }));
    expect(cardTitles('À faire')).toEqual(['Envoyer le devis']);
    expect(cardTitles('En cours')).toEqual([]);
    fireEvent.click(within(priority).getByRole('button', { name: 'Toutes' }));
    expect(cardTitles('En cours')).toHaveLength(1);
  });

  it.each([404, 400])('says the board is not found on a %i', async (status) => {
    answer({ '/auth/me': user, '/boards/b1': new ApiError(status, undefined) });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { name: 'Tableau introuvable' });
    expect(
      screen
        .getByRole('link', { name: 'Retour à mes tableaux' })
        .getAttribute('href'),
    ).toBe('/boards');
  });

  it('offers to try again when the network fails', async () => {
    answer({
      '/auth/me': user,
      '/boards/b1': new TypeError('Failed to fetch'),
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', {
      name: 'Impossible de charger le tableau',
    });
    api.mockClear();
    answer({ '/auth/me': user, '/boards/b1': board });
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    expect(api).toHaveBeenCalledWith('/boards/b1', expect.anything());
  });

  it('says so from the first network failure, while trying again', async () => {
    answer({
      '/auth/me': user,
      '/boards/b1': new TypeError('Failed to fetch'),
    });
    renderIntl(<BoardPage id="b1" />, 'fr', { retry: 2, retryDelay: 60_000 });
    await screen.findByRole('heading', {
      name: 'Impossible de charger le tableau',
    });
    expect(screen.getByRole('button', { name: 'Réessayer' }).ariaBusy).toBe(
      'true',
    );
  });

  it('says so at once when the browser is offline, then loads once back', async () => {
    onlineManager.setOnline(false);
    answer({ '/auth/me': user, '/boards/b1': board });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    // Known from the boards page, which led here.
    act(() => {
      queryClient.setQueryData(ME_KEY, user);
    });
    await screen.findByRole('heading', {
      name: 'Impossible de charger le tableau',
    });
    act(() => {
      onlineManager.setOnline(true);
    });
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
  });

  it('says something went wrong on a server error', async () => {
    answer({ '/auth/me': user, '/boards/b1': new ApiError(500, undefined) });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { name: 'Un problème est survenu' });
    expect(screen.getByRole('link', { name: 'Mes tableaux' })).toBeTruthy();
  });

  describe('its « … » menu', () => {
    const openActions = () =>
      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Actions du tableau Site du studio',
        }),
        { key: 'Enter' },
      );

    it('edits the board in a dialog', async () => {
      await showBoard();
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Modifier…' }));
      const dialog = screen.getByRole('dialog', {
        name: 'Modifier le tableau',
      });
      expect(
        (within(dialog).getByLabelText('Titre') as HTMLInputElement).value,
      ).toBe('Site du studio');
    });

    it('deletes the board, then goes back to the boards', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'DELETE /boards/b1': null,
        '/boards': [],
      });
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Supprimer le tableau',
        }),
      );
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
      expect(api).toHaveBeenCalledWith('/boards/b1', { method: 'DELETE' });
    });

    it('does not load the deleted board again before leaving', async () => {
      await showBoard();
      let deleted = false;
      api.mockImplementation((path: string, init?: { method?: string }) => {
        if (path === '/auth/me') return Promise.resolve(user);
        if (init?.method === 'DELETE') {
          deleted = true;
          return Promise.resolve(undefined);
        }
        if (path === '/boards') return Promise.resolve([]);
        return deleted
          ? Promise.reject(new ApiError(404, undefined))
          : Promise.resolve(board);
      });
      api.mockClear();
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Supprimer le tableau',
        }),
      );
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(
        api.mock.calls.filter(
          ([path, init]) => path === '/boards/b1' && init?.method !== 'DELETE',
        ),
      ).toEqual([]);
      expect(screen.queryByText('Tableau introuvable')).toBeNull();
      expect(
        screen.getByRole('heading', { level: 1, name: 'Site du studio' }),
      ).toBeTruthy();
    });

    it('stays when the deletion is cancelled', async () => {
      await showBoard();
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(replace).not.toHaveBeenCalled();
    });
  });

  describe('adding cards and lists', () => {
    it('offers to add a card in each list, and a list after them', async () => {
      await showBoard();
      for (const name of ['À faire', 'En cours', 'Terminé']) {
        expect(
          within(listRegion(name)).getByRole('button', {
            name: 'Ajouter une carte',
          }),
        ).toBeTruthy();
      }
      expect(
        screen.getByRole('button', { name: 'Ajouter une liste' }),
      ).toBeTruthy();
    });

    it('keeps a single field open on the board', async () => {
      await showBoard();
      fireEvent.click(
        within(listRegion('À faire')).getByRole('button', {
          name: 'Ajouter une carte',
        }),
      );
      expect(
        screen.getByRole('textbox', { name: 'Titre de la carte' }),
      ).toBeTruthy();
      fireEvent.click(
        within(listRegion('En cours')).getByRole('button', {
          name: 'Ajouter une carte',
        }),
      );
      expect(
        screen.getAllByRole('textbox', { name: 'Titre de la carte' }),
      ).toHaveLength(1);
      expect(
        within(listRegion('À faire')).getByRole('button', {
          name: 'Ajouter une carte',
        }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole('button', { name: 'Ajouter une liste' }),
      );
      expect(
        screen.queryByRole('textbox', { name: 'Titre de la carte' }),
      ).toBeNull();
      expect(
        screen.getByRole('textbox', { name: 'Nom de la liste' }),
      ).toBeTruthy();
    });

    it('gives the focus back to the button once closed with Escape', async () => {
      await showBoard();
      const open = () =>
        within(listRegion('En cours')).getByRole('button', {
          name: 'Ajouter une carte',
        });
      fireEvent.click(open());
      fireEvent.keyDown(
        screen.getByRole('textbox', { name: 'Titre de la carte' }),
        { key: 'Escape' },
      );
      expect(document.activeElement).toBe(open());
      fireEvent.click(
        screen.getByRole('button', { name: 'Ajouter une liste' }),
      );
      fireEvent.keyDown(
        screen.getByRole('textbox', { name: 'Nom de la liste' }),
        { key: 'Escape' },
      );
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Ajouter une liste' }),
      );
    });

    it('keeps a card added under a filter until the filter changes', async () => {
      await showBoard();
      fireEvent.change(
        screen.getByRole('searchbox', { name: 'Filtrer les cartes' }),
        { target: { value: 'devis' } },
      );
      const added = card('l1', 'Appeler le client');
      const [todo, ...rest] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': {
          ...board,
          lists: [{ ...todo!, cards: [...todo!.cards, added] }, ...rest],
        },
        'POST /cards': added,
      });
      fireEvent.click(
        within(listRegion('À faire')).getByRole('button', {
          name: 'Ajouter une carte',
        }),
      );
      const field = screen.getByRole('textbox', { name: 'Titre de la carte' });
      fireEvent.change(field, { target: { value: 'Appeler le client' } });
      fireEvent.keyDown(field, { key: 'Enter' });

      await waitFor(() =>
        expect(cardTitles('À faire')).toEqual([
          'Envoyer le devis',
          'Appeler le client',
        ]),
      );
      expect(count('À faire')).toContain('2');
      fireEvent.change(
        screen.getByRole('searchbox', { name: 'Filtrer les cartes' }),
        { target: { value: 'devi' } },
      );
      expect(cardTitles('À faire')).toEqual(['Envoyer le devis']);
    });

    it('shows only « Ajouter une liste » on a board without lists', async () => {
      answer({ '/auth/me': user, '/boards/b1': { ...board, lists: [] } });
      renderIntl(<BoardPage id="b1" />);
      expect(
        await screen.findByRole('button', { name: 'Ajouter une liste' }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: 'Ajouter une carte' }),
      ).toBeNull();
    });
  });

  describe('list menu', () => {
    const listMenu = (name: string) => {
      const button = screen.getByRole('button', {
        name: `Actions de la liste ${name}`,
      });
      fireEvent.keyDown(button, { key: 'Enter' });
      return button;
    };

    it('renames a list in a dialog, then gives the focus back to its menu', async () => {
      await showBoard();
      const button = listMenu('En cours');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Renommer…' }));
      const dialog = await screen.findByRole('dialog', {
        name: 'Renommer la liste',
      });
      expect(
        (within(dialog).getByLabelText('Nom') as HTMLInputElement).value,
      ).toBe('En cours');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement).toBe(button);
    });

    it('moves a list right, menu open, and says where it is now', async () => {
      await showBoard();
      const [todo, doing, done] = board.lists;
      listMenu('En cours');
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [todo, done, doing] },
        'PATCH /lists/l2': {},
      });
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Déplacer vers la droite' }),
      );
      await waitFor(() =>
        expect(api).toHaveBeenCalledWith('/lists/l2', {
          method: 'PATCH',
          body: { position: 4 },
        }),
      );
      expect(screen.getByRole('menu')).toBeTruthy();
      await waitFor(() =>
        // dnd-kit has its own live region: ours is the <output>.
        expect(
          screen
            .getAllByRole('status', { hidden: true })
            .find((region) => region.tagName === 'OUTPUT')?.textContent,
        ).toBe('En cours, liste 3 sur 3'),
      );
      expect(
        screen
          .getAllByRole('heading', { level: 2, hidden: true })
          .map((heading) => heading.textContent),
      ).toEqual(['À faire', 'Terminé', 'En cours']);
    });

    it('moves a list left', async () => {
      await showBoard();
      answer({ '/auth/me': user, '/boards/b1': board, 'PATCH /lists/l2': {} });
      listMenu('En cours');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Déplacer vers la gauche' }),
      );
      await waitFor(() =>
        expect(api).toHaveBeenCalledWith('/lists/l2', {
          method: 'PATCH',
          body: { position: 0 },
        }),
      );
    });

    it('cannot move again while a move is on its way', async () => {
      await showBoard();
      answer({ '/auth/me': user, '/boards/b1': board });
      listMenu('En cours');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Déplacer vers la droite' }),
      );
      expect(
        screen
          .getByRole('menuitem', { name: 'Déplacer vers la gauche' })
          .getAttribute('aria-disabled'),
      ).toBe('true');
    });

    it('reports a failed move in a toast, order unchanged', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'PATCH /lists/l2': new TypeError('Failed to fetch'),
      });
      listMenu('En cours');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Déplacer vers la droite' }),
      );
      expect((await screen.findByRole('alert')).textContent).toContain(
        'La liste n’a pas pu être déplacée.',
      );
      expect(
        screen
          .getAllByRole('heading', { level: 2, hidden: true })
          .map((heading) => heading.textContent),
      ).toEqual(['À faire', 'En cours', 'Terminé']);
    });

    describe('colour', () => {
      const pick = (name: string) => {
        fireEvent.click(screen.getByRole('menuitem', { name: /^Couleur/ }));
        fireEvent.click(screen.getByRole('menuitemradio', { name }));
      };
      const patches = () =>
        api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

      it('shows the colour at once, sending quick changes one at a time', async () => {
        await showBoard();
        api.mockImplementation((path: string, init?: { method?: string }) => {
          if (path === '/auth/me') return Promise.resolve(user);
          if (init?.method === 'PATCH') return new Promise(() => {});
          return Promise.resolve(board);
        });
        listMenu('En cours');
        pick('Bleu');
        pick('Vert');
        await waitFor(() =>
          expect(api).toHaveBeenCalledWith('/lists/l2', {
            method: 'PATCH',
            body: { color: 'BLUE' },
          }),
        );
        fireEvent.click(screen.getByRole('menuitem', { name: /^Couleur/ }));
        expect(
          screen
            .getByRole('menuitemradio', { name: 'Vert' })
            .getAttribute('aria-checked'),
        ).toBe('true');
        expect(patches()).toHaveLength(1);
      });

      it('sends nothing for the colour it already has', async () => {
        await showBoard();
        answer({ '/auth/me': user, '/boards/b1': board });
        listMenu('En cours');
        pick('Turquoise');
        expect(patches()).toHaveLength(0);
      });

      it('reports a failed change in a toast', async () => {
        await showBoard();
        answer({
          '/auth/me': user,
          '/boards/b1': board,
          'PATCH /lists/l2': new TypeError('Failed to fetch'),
        });
        listMenu('En cours');
        pick('Bleu');
        expect(
          await screen.findByText(
            'La couleur de la liste n’a pas pu être changée.',
          ),
        ).toBeTruthy();
      });

      const failColour = async () => {
        await showBoard();
        answer({
          '/auth/me': user,
          '/boards/b1': board,
          'PATCH /lists/l2': new TypeError('Failed to fetch'),
        });
        listMenu('En cours');
        pick('Bleu');
        await screen.findByText(
          'La couleur de la liste n’a pas pu être changée.',
        );
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      };
      const retry = () =>
        fireEvent.click(
          screen.getByRole('button', { name: 'Réessayer', hidden: true }),
        );
      const colourPatches = (listId: string) =>
        patches().filter(([path]) => path === `/lists/${listId}`);

      it('sends the colour again from the toast', async () => {
        await failColour();
        answer({
          '/auth/me': user,
          '/boards/b1': board,
          'PATCH /lists/l2': {},
        });
        retry();
        await waitFor(() => expect(colourPatches('l2')).toHaveLength(2));
        expect(colourPatches('l2')[1][1]).toEqual({
          method: 'PATCH',
          body: { color: 'BLUE' },
        });
      });

      it('sends a retry after the colours already on their way', async () => {
        await failColour();
        let answerL1: (value: unknown) => void = () => {};
        api.mockImplementation((path: string, init?: { method?: string }) => {
          if (path === '/auth/me') return Promise.resolve(user);
          if (path === '/lists/l1' && init?.method === 'PATCH')
            return new Promise((resolve) => (answerL1 = resolve));
          if (init?.method === 'PATCH') return Promise.resolve({});
          return Promise.resolve(board);
        });
        listMenu('À faire');
        pick('Vert');
        await waitFor(() => expect(colourPatches('l1')).toHaveLength(1));
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        retry();
        expect(colourPatches('l2')).toHaveLength(1);
        answerL1({});
        await waitFor(() => expect(colourPatches('l2')).toHaveLength(2));
      });
    });

    it('deletes an empty list at once', async () => {
      await showBoard();
      answer({ '/auth/me': user, '/boards/b1': board, 'DELETE /lists/l3': {} });
      listMenu('Terminé');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Supprimer la liste' }),
      );
      await waitFor(() =>
        expect(api).toHaveBeenCalledWith('/lists/l3', { method: 'DELETE' }),
      );
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('asks first for a list with cards, archived ones counted', async () => {
      await showBoard();
      listMenu('À faire');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Supprimer la liste' }),
      );
      const dialog = await screen.findByRole('alertdialog');
      expect(dialog.textContent).toContain('Ses 3 cartes, dont 1 archivée');
      expect(api.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(
        false,
      );
    });

    it('reports a failed deletion of an empty list in a toast', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'DELETE /lists/l3': new ApiError(500, undefined),
      });
      listMenu('Terminé');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Supprimer la liste' }),
      );
      expect((await screen.findByRole('alert')).textContent).toContain(
        'La liste n’a pas pu être supprimée.',
      );
    });

    it('puts the focus on « Ajouter une liste » once an empty list is deleted', async () => {
      await showBoard();
      const [todo, doing] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [todo, doing] },
        'DELETE /lists/l3': {},
      });
      listMenu('Terminé');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Supprimer la liste' }),
      );
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Ajouter une liste' }),
        ),
      );
    });

    it('puts the focus on « Ajouter une liste » once a list with cards is deleted', async () => {
      await showBoard();
      const [, doing, done] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [doing, done] },
        'DELETE /lists/l1': {},
      });
      listMenu('À faire');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Supprimer la liste' }),
      );
      const dialog = await screen.findByRole('alertdialog');
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Supprimer la liste' }),
      );
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Ajouter une liste' }),
        ),
      );
    });

    it('retries a move from the board as it is now', async () => {
      const { queryClient } = await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'PATCH /lists/l3': new TypeError('Failed to fetch'),
      });
      listMenu('Terminé');
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Déplacer vers la gauche' }),
      );
      await screen.findByRole('alert');
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      // Meanwhile the board changed (another move, another tab).
      const [todo, doing, done] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': {
          ...board,
          lists: [
            { ...todo!, position: 1 },
            { ...doing!, position: 10 },
            { ...done!, position: 20 },
          ],
        },
        'PATCH /lists/l3': {},
      });
      await act(() => queryClient.invalidateQueries());
      fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
      await waitFor(() =>
        expect(api).toHaveBeenCalledWith('/lists/l3', {
          method: 'PATCH',
          body: { position: 5.5 },
        }),
      );
    });
  });
});

describe('BoardPage, collapsed lists', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const collapse = (name: string) =>
    fireEvent.click(
      screen.getByRole('button', { name: `Replier la liste ${name}` }),
    );
  const strip = (name: string) =>
    screen.getByRole('button', { name: `Déplier la liste ${name}` });

  it('collapses a list: its cards hidden, its count kept, the focus on its strip', async () => {
    await showBoard();
    collapse('À faire');
    expect(cardTitles('À faire')).toEqual([]);
    expect(listRegion('À faire').textContent).toContain('2');
    expect(document.activeElement).toBe(strip('À faire'));
    expect(cardTitles('En cours')).toEqual(['Maquette de la galerie']);
  });

  it('opens it again, the focus back on its button', async () => {
    await showBoard();
    collapse('À faire');
    fireEvent.click(strip('À faire'));
    expect(cardTitles('À faire')).toEqual([
      'Envoyer le devis',
      'Choisir l’hébergeur',
    ]);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Replier la liste À faire' }),
    );
  });

  it('stays collapsed when the board is opened again in this browser', async () => {
    const { unmount } = await showBoard();
    collapse('En cours');
    unmount();
    await showBoard();
    expect(strip('En cours')).toBeTruthy();
  });

  it('counts the cards the filter shows', async () => {
    await showBoard();
    collapse('À faire');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'devis' },
    });
    expect(listRegion('À faire').textContent).toContain('1');
    expect(listRegion('À faire').textContent).not.toContain('2');
  });

  it('closes the field opened to add a card as its list collapses', async () => {
    await showBoard();
    fireEvent.click(
      within(listRegion('À faire')).getByRole('button', {
        name: /Ajouter une carte/,
      }),
    );
    collapse('À faire');
    fireEvent.click(strip('À faire'));
    expect(within(listRegion('À faire')).queryByRole('textbox')).toBeNull();
  });
});

describe('BoardPage, drag and drop', () => {
  const live = () =>
    document.querySelector('[id^="DndLiveRegion"]')?.textContent;

  it('says a card can be dragged, and how', async () => {
    await showBoard();
    const card = screen.getByRole('link', { name: 'Envoyer le devis' });
    expect(card.getAttribute('aria-roledescription')).toBe('carte déplaçable');
    const help = document.getElementById(
      card.getAttribute('aria-describedby') ?? '',
    );
    expect(help?.textContent).toBe(
      'Pour déplacer la carte, appuyez sur Espace, puis sur les flèches ; Espace pour la poser, Échap pour annuler.',
    );
  });

  it('picks a card up with Space, not with Enter (which opens it)', async () => {
    await showBoard();
    const card = screen.getByRole('link', { name: 'Envoyer le devis' });
    card.focus();
    fireEvent.keyDown(card, { code: 'Enter', key: 'Enter' });
    expect(live()).toBeFalsy();
    fireEvent.keyDown(card, { code: 'Space', key: ' ' });
    // Picked up, then over its own place.
    await waitFor(() =>
      expect(live()).toMatch(/^Carte Envoyer le devis (prise\.|: À faire)/),
    );
    fireEvent.keyDown(card, { code: 'Escape', key: 'Escape' });
    await waitFor(() => expect(live()).toBe('Déplacement annulé.'));
    expect(api.mock.calls.map(([path]) => path)).not.toContain('/cards/c1');
  });

  it('does not pick a list up with Space on its « … » button', async () => {
    await showBoard();
    const [button] = screen.getAllByRole('button', {
      name: /Actions de la liste/,
    });
    button!.focus();
    fireEvent.keyDown(button!, { code: 'Space', key: ' ' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(live()).toBeFalsy();
  });
});

describe('BoardPage, the card modal', () => {
  const cardLink = (name: string) => screen.getByRole('link', { name });

  it('opens a card in a modal at its own address', async () => {
    await showBoard();
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog', {
      name: 'Envoyer le devis',
    });
    expect(modal.textContent).toContain('Dans la liste À faire');
    expect(
      within(modal)
        .getAllByRole('button')
        .map((button) =>
          button.getAttribute('aria-labelledby') ? button.textContent : null,
        )
        .filter(Boolean),
    ).toEqual(['Haute', 'Aucune échéance', 'À faire']);
    expect(push).toHaveBeenCalledWith(null, '', '/boards/b1?card=c1');
  });

  it('closes with Escape, going back, and gives the focus back to the card', async () => {
    await showBoard();
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(back).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(cardLink('Envoyer le devis')),
    );
  });

  it('opens an archived card from its link, saying it is archived', async () => {
    search = 'card=c3';
    answer({ '/auth/me': user, '/boards/b1': board });
    renderIntl(<BoardPage id="b1" />);
    const modal = await screen.findByRole('dialog', { name: 'Ancienne idée' });
    expect(modal.textContent).toContain('Cette carte est archivée.');
  });

  it('cleans a link to a card that does not exist, and says so', async () => {
    search = 'card=inconnue';
    await showBoard();
    await screen.findByText('Cette carte n’existe plus.');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/boards/b1');
  });

  it('waits for a fresh board before saying a linked card is gone', async () => {
    search = 'card=c99';
    const fresh = {
      ...board,
      lists: board.lists.map((l) =>
        l.id === 'l3'
          ? { ...l, cards: [{ ...card('l3', 'Carte toute neuve'), id: 'c99' }] }
          : l,
      ),
    };
    answer({ '/auth/me': user, '/boards/b1': fresh });
    renderIntl(<BoardPage id="b1" />, 'fr', {}, (queryClient) => {
      queryClient.setQueryData(ME_KEY, user);
      queryClient.setQueryData(['boards', 'b1'], board);
    });
    await screen.findByRole('dialog', { name: 'Carte toute neuve' });
    expect(screen.queryByText('Cette carte n’existe plus.')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('closes when the card is deleted elsewhere while open', async () => {
    search = 'card=c4';
    answer({ '/auth/me': user, '/boards/b1': board });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('dialog', { name: 'Maquette de la galerie' });
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        lists: board.lists.map((l) => ({
          ...l,
          cards: l.cards.filter((c) => (c as { id: string }).id !== 'c4'),
        })),
      });
    });
    await screen.findByText('Cette carte n’existe plus.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('puts the focus on the modal itself, not in the title', async () => {
    await showBoard();
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    await waitFor(() => expect(document.activeElement).toBe(modal));
  });

  it('keeps the modal open on Escape in a changed title, which it undoes', async () => {
    await showBoard();
    fireEvent.click(cardLink('Envoyer le devis'));
    const title = await screen.findByRole('textbox', {
      name: 'Titre de la carte',
    });
    title.focus();
    fireEvent.change(title, { target: { value: 'Autre' } });
    fireEvent.keyDown(title, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeDefined();
    expect((title as HTMLTextAreaElement).value).toBe('Envoyer le devis');
    fireEvent.keyDown(title, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the modal open when a new priority takes the card out of the filter', async () => {
    await showBoard();
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Priorité' })).getByRole(
        'button',
        { name: 'Haute' },
      ),
    );
    fireEvent.click(cardLink('Envoyer le devis'));
    await screen.findByRole('dialog', { name: 'Envoyer le devis' });
    const lowered = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) =>
          (c as { id: string }).id === 'c1'
            ? { ...(c as object), priority: 'LOW' }
            : c,
        ),
      })),
    };
    answer({
      '/auth/me': user,
      '/boards/b1': lowered,
      'PATCH /cards/c1': {},
    });
    fireEvent.keyDown(screen.getByRole('button', { name: /^Priorité/ }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Basse' }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /^Priorité/ }).textContent,
      ).toContain('Basse'),
    );
    expect(
      screen.getByRole('dialog', { name: 'Envoyer le devis' }),
    ).toBeDefined();
  });

  it('closes quietly once the card is sent to another board', async () => {
    const without = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.filter((c) => (c as { id: string }).id !== 'c1'),
      })),
    };
    const other = {
      id: 'b2',
      title: 'Comptabilité 2026',
      description: null,
      createdAt: '2026-12-03T10:00:00.000Z',
      lists: [list('l9', 'À traiter', [])],
    };
    let moved = false;
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (path === '/boards') return Promise.resolve([board, other]);
      if (path === '/boards/b2') return Promise.resolve(other);
      if (init?.method === 'PATCH') {
        moved = true;
        return Promise.resolve({});
      }
      return Promise.resolve(moved ? without : board);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    await screen.findByRole('dialog');
    fireEvent.keyDown(screen.getByRole('button', { name: /^Liste/ }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Autre tableau…' }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Comptabilité 2026' }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'À traiter' }));
    await screen.findByText(
      'Carte déplacée vers Comptabilité 2026 · À traiter',
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Cette carte n’existe plus.')).toBeNull();
  });

  it('ticks a checklist item at once, on the board too, before the API answers', async () => {
    const withItem = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) =>
          (c as { id: string }).id === 'c1'
            ? {
                ...(c as object),
                checklist: [
                  {
                    id: 'i1',
                    cardId: 'c1',
                    text: 'Relire le devis',
                    done: false,
                    position: 1,
                  },
                ],
              }
            : c,
        ),
      })),
    };
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'PATCH') return new Promise(() => {});
      return Promise.resolve(withItem);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    const box = within(modal).getByRole('checkbox', {
      name: 'Relire le devis',
    }) as HTMLInputElement;
    fireEvent.click(box);
    await waitFor(() => expect(box.checked).toBe(true));
    await waitFor(() =>
      expect(
        within(modal).getByRole('region', { name: 'Checklist' }).textContent,
      ).toContain('1/1'),
    );
    // The board behind the modal is hidden from the accessibility tree.
    expect(
      document.querySelector('[data-card-id="c1"]')?.closest('li')?.textContent,
    ).toContain('1/1');
  });

  it('archives the card, which stays open and editable, then restores it', async () => {
    const archived = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) =>
          (c as { id: string }).id === 'c1'
            ? { ...(c as object), archived: true }
            : c,
        ),
      })),
    };
    let state = board;
    api.mockImplementation(
      (path: string, init?: { method?: string; body?: unknown }) => {
        if (path === '/auth/me') return Promise.resolve(user);
        if (init?.method === 'PATCH') {
          state = (init.body as { archived: boolean }).archived
            ? archived
            : board;
          return Promise.resolve({});
        }
        return Promise.resolve(state);
      },
    );
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Archiver' }));
    await within(modal).findByText('Cette carte est archivée.');
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { archived: true },
    });
    expect(
      within(modal).queryByRole('button', { name: 'Archiver' }),
    ).toBeNull();
    fireEvent.click(
      within(modal).getAllByRole('button', { name: 'Restaurer' })[0]!,
    );
    await waitFor(() =>
      expect(within(modal).queryByText('Cette carte est archivée.')).toBeNull(),
    );
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { archived: false },
    });
  });

  it('archives the card at once, before the API answers', async () => {
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'PATCH') return new Promise(() => {});
      return Promise.resolve(board);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Archiver' }));
    await within(modal).findByText('Cette carte est archivée.');
  });

  it('still says a card is gone once its own deletion has failed', async () => {
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'DELETE')
        return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(board);
    });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Supprimer la carte' }),
    );
    await screen.findByText('La carte n’a pas pu être supprimée.');
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        lists: board.lists.map((l) => ({
          ...l,
          cards: l.cards.filter((c) => (c as { id: string }).id !== 'c1'),
        })),
      });
    });
    await screen.findByText('Cette carte n’existe plus.');
  });

  it('deletes the card after asking, then gives the focus to its list', async () => {
    const without = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.filter((c) => (c as { id: string }).id !== 'c1'),
      })),
    };
    let gone = false;
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'DELETE') {
        gone = true;
        return Promise.resolve(undefined);
      }
      return Promise.resolve(gone ? without : board);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(cardLink('Envoyer le devis'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Supprimer la carte' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Cette carte n’existe plus.')).toBeNull();
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-add-card')).toBe('l1'),
    );
  });
});

describe('BoardPage, the archives', () => {
  const archivesButton = () =>
    screen.getByRole('button', { name: /^Archives/ });
  // Found by its slot: under a card's modal, it is hidden from the tree.
  const drawer = () =>
    document.querySelector<HTMLElement>('[data-slot="drawer-content"]')!;

  it('counts the archived cards on its button', async () => {
    await showBoard();
    expect(archivesButton().textContent).toBe('Archives 1');
  });

  it('shows no count without any archived card', async () => {
    answer({
      '/auth/me': user,
      '/boards/b1': { ...board, lists: [list('l1', 'À faire', [])] },
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    expect(archivesButton().textContent).toBe('Archives');
  });

  it('restores a card at once, before the API answers', async () => {
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'PATCH') return new Promise(() => {});
      return Promise.resolve(board);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(archivesButton());
    fireEvent.click(
      within(drawer()).getByRole('button', { name: /^Restaurer/ }),
    );
    await waitFor(() =>
      expect(drawer().textContent).not.toContain('Ancienne idée'),
    );
  });

  it('opens the archives, then gives the focus back to its button', async () => {
    await showBoard();
    const button = archivesButton();
    button.focus();
    fireEvent.click(button);
    expect(drawer().textContent).toContain('Ancienne idée');
    fireEvent.keyDown(drawer(), { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /^Archives/ })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('opens a card over the archives, and comes back to it', async () => {
    await showBoard();
    fireEvent.click(archivesButton());
    fireEvent.click(
      within(drawer()).getByRole('button', { name: 'Ancienne idée' }),
    );
    expect(push).toHaveBeenCalledWith(null, '', '/boards/b1?card=c3');
    const modal = await screen.findByRole('dialog', { name: 'Ancienne idée' });
    expect(drawer().textContent).toContain('Ancienne idée');
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Ancienne idée' }),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        drawer().querySelector('[data-archived-card="c3"]'),
      ),
    );
  });

  it('gives the focus to the archives title when the card opened from them was restored', async () => {
    const restored = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) => ({ ...(c as object), archived: false })),
      })),
    };
    let state: unknown = board;
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'PATCH') {
        state = restored;
        return Promise.resolve({});
      }
      return Promise.resolve(state);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Site du studio' });
    fireEvent.click(archivesButton());
    fireEvent.click(
      within(drawer()).getByRole('button', { name: 'Ancienne idée' }),
    );
    const modal = await screen.findByRole('dialog', { name: 'Ancienne idée' });
    fireEvent.click(
      within(modal).getAllByRole('button', { name: 'Restaurer' })[0]!,
    );
    await waitFor(() =>
      expect(within(modal).queryByText('Cette carte est archivée.')).toBeNull(),
    );
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Ancienne idée' }),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        drawer().querySelector('[data-archives-title]'),
      ),
    );
  });
});
