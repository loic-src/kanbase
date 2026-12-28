import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { Priority } from '@kanbase/shared';
import { focusManager, onlineManager } from '@tanstack/react-query';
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
import { richDoc } from '../../test/rich-text';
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
  email: 'camille@example.com',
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
  title: 'Studio website',
  description: 'Gallery, pricing, contact.',
  createdAt: '2026-12-01T10:00:00.000Z',
  lists: [
    list('l1', 'To do', [
      card('l1', 'Send the quote', { priority: 'HIGH' }),
      card('l1', 'Choose the web host', { priority: 'LOW' }),
      card('l1', 'Old idea', { archived: true }),
    ]),
    list('l2', 'In progress', [card('l2', 'Gallery mockup')]),
    list('l3', 'Done', []),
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

async function showBoard(shown: object = board) {
  answer({ '/auth/me': user, '/boards/b1': shown });
  const rendered = renderIntl(<BoardPage id="b1" />);
  await screen.findByRole('heading', { level: 1, name: 'Studio website' });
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
  focusManager.setFocused(undefined);
});

describe('BoardPage', () => {
  it('shows nothing until the user is known', () => {
    answer({ '/boards/b1': board });
    renderIntl(<BoardPage id="b1" />);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('shows the board: title, description, lists in order', async () => {
    await showBoard();
    // "My boards" is in the sidebar (AppShell), no more above the title.
    expect(screen.queryByRole('link', { name: 'My boards' })).toBeNull();
    // Plain text: it is edited with "Edit…" only.
    expect(screen.getByText('Gallery, pricing, contact.')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Gallery, pricing, contact.' }),
    ).toBeNull();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['To do', 'In progress', 'Done']);
  });

  it('renews the tab title (server metadata) once the board is renamed', async () => {
    const { queryClient } = await showBoard();
    expect(refresh).not.toHaveBeenCalled();
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        title: 'Lumière website',
      });
    });
    await screen.findByRole('heading', { level: 1, name: 'Lumière website' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('says that a board has no description, as its tile does', async () => {
    answer({ '/auth/me': user, '/boards/b1': { ...board, description: null } });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    expect(screen.getByText('No description')).toBeTruthy();
  });

  it('hides archived cards and does not count them', async () => {
    await showBoard();
    expect(cardTitles('To do')).toEqual([
      'Send the quote',
      'Choose the web host',
    ]);
    expect(count('To do')).toContain('2 cards');
  });

  it('marks the text searched in the titles of the cards shown', async () => {
    await showBoard();
    const filter = screen.getByRole('searchbox', {
      name: 'Search cards',
    });
    fireEvent.change(filter, { target: { value: 'QUOTE' } });
    const marks = () =>
      [...document.querySelectorAll('mark')].map((mark) => mark.textContent);
    expect(marks()).toEqual(['quote']);
    expect(cardTitles('To do')).toEqual(['Send the quote']);

    fireEvent.keyDown(filter, { key: 'Escape' });
    expect(marks()).toEqual([]);
  });

  it('filters the cards by text, counts follow, Escape brings them back', async () => {
    await showBoard();
    const filter = screen.getByRole('searchbox', {
      name: 'Search cards',
    });
    fireEvent.change(filter, { target: { value: 'quote' } });
    expect(cardTitles('To do')).toEqual(['Send the quote']);
    expect(count('To do')).toContain('1 card');
    expect(cardTitles('In progress')).toEqual([]);
    expect(count('In progress')).toContain('0 cards');

    fireEvent.change(filter, { target: { value: 'zzz' } });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);

    fireEvent.keyDown(filter, { key: 'Escape' });
    expect(cardTitles('To do')).toHaveLength(2);
    expect(cardTitles('In progress')).toHaveLength(1);
  });

  it('filters the cards by priority', async () => {
    await showBoard();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const priority = screen.getByRole('group', { name: 'Priority' });
    fireEvent.click(within(priority).getByRole('button', { name: 'High' }));
    expect(cardTitles('To do')).toEqual(['Send the quote']);
    expect(cardTitles('In progress')).toEqual([]);
    fireEvent.click(within(priority).getByRole('button', { name: 'High' }));
    expect(cardTitles('In progress')).toHaveLength(1);
    // Alone on the board: nobody to choose from.
    expect(screen.queryByRole('group', { name: 'Assigned to' })).toBeNull();
  });

  describe('filtering by person', () => {
    const person = (id: string, firstName: string, lastName: string) => ({
      id,
      firstName,
      lastName,
      email: `${id}@example.com`,
      role: id === 'e1' ? 'OWNER' : 'EDITOR',
    });
    const lea = person('e1', 'Léa', 'Bernard');
    const otherLea = person('e2', 'Léa', 'Roux');
    const me = person(user.id, 'Camille', 'Martin');
    const [todo, ...rest] = board.lists;
    const shared = (members: object[]) => ({
      ...board,
      members,
      lists: [
        {
          ...todo!,
          cards: [
            { ...card('l1', 'For Léa'), assigneeIds: [lea.id] },
            { ...card('l1', 'For me'), assigneeIds: [me.id] },
            { ...card('l1', 'For nobody'), assigneeIds: [] },
          ],
        },
        ...rest,
      ],
    });
    const people = () => screen.getByRole('group', { name: 'Assigned to' });
    const choose = (name: string) =>
      fireEvent.click(within(people()).getByRole('button', { name }));

    it('offers oneself first, tells apart two people of one first name', async () => {
      await showBoard(shared([lea, otherLea, me]));
      fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
      expect(
        within(people())
          .getAllByRole('button')
          .map((button) => button.querySelector('.truncate')?.textContent),
      ).toEqual(['Me', 'Nobody', 'Léa B.', 'Léa R.']);
    });

    it('shows the cards of those chosen, says how many filters, clears them', async () => {
      await showBoard(shared([lea, me]));
      fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
      choose('Léa Bernard');
      // Followed by who it is assigned to.
      expect(cardTitles('To do')).toEqual([expect.stringMatching(/^For Léa/)]);
      choose('Nobody');
      expect(cardTitles('To do')).toEqual([
        expect.stringMatching(/^For Léa/),
        'For nobody',
      ]);

      expect(
        screen.getByRole('button', { name: 'Filter, 2 active' }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(cardTitles('To do')).toHaveLength(3);
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Filter' }),
      );
    });

    it('forgets someone who has left the board', async () => {
      const { queryClient } = await showBoard(shared([lea, otherLea, me]));
      fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
      choose('Léa Roux');
      expect(cardTitles('To do')).toEqual([]);
      act(() => {
        queryClient.setQueryData(['boards', 'b1'], shared([lea, me]));
      });
      await waitFor(() => expect(cardTitles('To do')).toHaveLength(3));
    });
  });

  it.each([404, 400])('says the board is not found on a %i', async (status) => {
    answer({ '/auth/me': user, '/boards/b1': new ApiError(status, undefined) });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { name: 'Board not found' });
    expect(
      screen
        .getByRole('link', { name: 'Back to my boards' })
        .getAttribute('href'),
    ).toBe('/boards');
  });

  // Removed from it, or the board deleted: the link was right.
  it('says a board lost while open is no longer available, and lists the boards again', async () => {
    const { queryClient } = await showBoard();
    queryClient.setQueryData(['boards'], [board]);
    answer({ '/auth/me': user, '/boards/b1': new ApiError(404, undefined) });
    await act(() =>
      queryClient.invalidateQueries({ queryKey: ['boards', 'b1'] }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'This board is no longer available',
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        '“Studio website” was deleted, or you no longer have access to it.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('404')).toBeNull();
    expect(screen.queryByText('Send the quote')).toBeNull();
    await waitFor(() =>
      expect(queryClient.getQueryState(['boards'])?.isInvalidated).toBe(true),
    );
  });

  it('offers to try again when the network fails', async () => {
    answer({
      '/auth/me': user,
      '/boards/b1': new TypeError('Failed to fetch'),
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', {
      name: "Couldn't load the board",
    });
    api.mockClear();
    answer({ '/auth/me': user, '/boards/b1': board });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    expect(api).toHaveBeenCalledWith('/boards/b1', expect.anything());
  });

  it('says so from the first network failure, while trying again', async () => {
    answer({
      '/auth/me': user,
      '/boards/b1': new TypeError('Failed to fetch'),
    });
    renderIntl(<BoardPage id="b1" />, 'en', { retry: 2, retryDelay: 60_000 });
    await screen.findByRole('heading', {
      name: "Couldn't load the board",
    });
    expect(screen.getByRole('button', { name: 'Try again' }).ariaBusy).toBe(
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
      name: "Couldn't load the board",
    });
    act(() => {
      onlineManager.setOnline(true);
    });
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
  });

  it('says something went wrong on a server error', async () => {
    answer({ '/auth/me': user, '/boards/b1': new ApiError(500, undefined) });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { name: 'Something went wrong' });
    expect(screen.getByRole('link', { name: 'My boards' })).toBeTruthy();
  });

  describe('its “…” menu', () => {
    const openActions = () =>
      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Actions for board Studio website',
        }),
        { key: 'Enter' },
      );

    it('edits the board in a dialog', async () => {
      await showBoard();
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Edit…' }));
      const dialog = screen.getByRole('dialog', {
        name: 'Edit board',
      });
      expect(
        (within(dialog).getByLabelText('Title') as HTMLInputElement).value,
      ).toBe('Studio website');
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
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Delete board',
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
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Delete board',
        }),
      );
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(
        api.mock.calls.filter(
          ([path, init]) => path === '/boards/b1' && init?.method !== 'DELETE',
        ),
      ).toEqual([]);
      expect(screen.queryByText('Board not found')).toBeNull();
      expect(
        screen.getByRole('heading', { level: 1, name: 'Studio website' }),
      ).toBeTruthy();
    });

    it('does not say "not found" when a check comes before it leaves', async () => {
      await showBoard({ ...board, version: 1 });
      let deleted = false;
      const gone = () => Promise.reject(new ApiError(404, undefined));
      api.mockImplementation((path: string, init?: { method?: string }) => {
        if (path === '/auth/me') return Promise.resolve(user);
        if (init?.method === 'DELETE') {
          deleted = true;
          return Promise.resolve(undefined);
        }
        if (path === '/boards') return Promise.resolve([]);
        if (deleted) return gone();
        return Promise.resolve(
          path.endsWith('/version') ? { version: 1 } : board,
        );
      });
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Delete board',
        }),
      );
      await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards'));
      act(() => focusManager.setFocused(false));
      act(() => focusManager.setFocused(true));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(screen.queryByText('Board not found')).toBeNull();
    });

    it('stays when the deletion is canceled', async () => {
      await showBoard();
      openActions();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(replace).not.toHaveBeenCalled();
    });
  });

  describe('adding cards and lists', () => {
    it('offers to add a card in each list, and a list after them', async () => {
      await showBoard();
      for (const name of ['To do', 'In progress', 'Done']) {
        expect(
          within(listRegion(name)).getByRole('button', {
            name: 'Add a card',
          }),
        ).toBeTruthy();
      }
      expect(screen.getByRole('button', { name: 'Add a list' })).toBeTruthy();
    });

    it('keeps a single field open on the board', async () => {
      await showBoard();
      fireEvent.click(
        within(listRegion('To do')).getByRole('button', {
          name: 'Add a card',
        }),
      );
      expect(screen.getByRole('textbox', { name: 'Card title' })).toBeTruthy();
      fireEvent.click(
        within(listRegion('In progress')).getByRole('button', {
          name: 'Add a card',
        }),
      );
      expect(
        screen.getAllByRole('textbox', { name: 'Card title' }),
      ).toHaveLength(1);
      expect(
        within(listRegion('To do')).getByRole('button', {
          name: 'Add a card',
        }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Add a list' }));
      expect(screen.queryByRole('textbox', { name: 'Card title' })).toBeNull();
      expect(screen.getByRole('textbox', { name: 'List name' })).toBeTruthy();
    });

    it('gives the focus back to the button once closed with Escape', async () => {
      await showBoard();
      const open = () =>
        within(listRegion('In progress')).getByRole('button', {
          name: 'Add a card',
        });
      fireEvent.click(open());
      fireEvent.keyDown(screen.getByRole('textbox', { name: 'Card title' }), {
        key: 'Escape',
      });
      expect(document.activeElement).toBe(open());
      fireEvent.click(screen.getByRole('button', { name: 'Add a list' }));
      fireEvent.keyDown(screen.getByRole('textbox', { name: 'List name' }), {
        key: 'Escape',
      });
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Add a list' }),
      );
    });

    it('keeps a card added under a filter until the filter changes', async () => {
      await showBoard();
      fireEvent.change(
        screen.getByRole('searchbox', { name: 'Search cards' }),
        { target: { value: 'quote' } },
      );
      const added = card('l1', 'Call the client');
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
        within(listRegion('To do')).getByRole('button', {
          name: 'Add a card',
        }),
      );
      const field = screen.getByRole('textbox', { name: 'Card title' });
      fireEvent.change(field, { target: { value: 'Call the client' } });
      fireEvent.keyDown(field, { key: 'Enter' });

      await waitFor(() =>
        expect(cardTitles('To do')).toEqual([
          'Send the quote',
          'Call the client',
        ]),
      );
      expect(count('To do')).toContain('2');
      fireEvent.change(
        screen.getByRole('searchbox', { name: 'Search cards' }),
        { target: { value: 'quot' } },
      );
      expect(cardTitles('To do')).toEqual(['Send the quote']);
    });

    it('shows only “Add a list” on a board without lists', async () => {
      answer({ '/auth/me': user, '/boards/b1': { ...board, lists: [] } });
      renderIntl(<BoardPage id="b1" />);
      expect(
        await screen.findByRole('button', { name: 'Add a list' }),
      ).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Add a card' })).toBeNull();
    });
  });

  describe('list menu', () => {
    const listMenu = (name: string) => {
      const button = screen.getByRole('button', {
        name: `Actions for list ${name}`,
      });
      fireEvent.keyDown(button, { key: 'Enter' });
      return button;
    };

    it('renames a list in a dialog, then gives the focus back to its menu', async () => {
      await showBoard();
      const button = listMenu('In progress');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename…' }));
      const dialog = await screen.findByRole('dialog', {
        name: 'Rename list',
      });
      expect(
        (within(dialog).getByLabelText('Name') as HTMLInputElement).value,
      ).toBe('In progress');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement).toBe(button);
    });

    it('moves a list right, menu open, and says where it is now', async () => {
      await showBoard();
      const [todo, doing, done] = board.lists;
      listMenu('In progress');
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [todo, done, doing] },
        'PATCH /lists/l2': {},
      });
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move right' }));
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
        ).toBe('In progress, list 3 of 3'),
      );
      expect(
        screen
          .getAllByRole('heading', { level: 2, hidden: true })
          .map((heading) => heading.textContent),
      ).toEqual(['To do', 'Done', 'In progress']);
    });

    it('does not repeat a move when someone else adds a list', async () => {
      const { queryClient } = await showBoard();
      const [todo, doing, done] = board.lists;
      const after = { ...board, lists: [todo, done, doing] };
      listMenu('In progress');
      answer({
        '/auth/me': user,
        '/boards/b1': after,
        'PATCH /lists/l2': {},
      });
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move right' }));
      await screen.findByText('In progress, list 3 of 3');
      act(() => {
        queryClient.setQueryData(['boards', 'b1'], {
          ...after,
          lists: [...after.lists, list('l9', 'Later', [])],
        });
      });
      await screen.findByText('Later');
      expect(screen.getByText('In progress, list 3 of 3')).toBeTruthy();
    });

    it('moves a list left', async () => {
      await showBoard();
      answer({ '/auth/me': user, '/boards/b1': board, 'PATCH /lists/l2': {} });
      listMenu('In progress');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move left' }));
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
      listMenu('In progress');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move right' }));
      expect(
        screen
          .getByRole('menuitem', { name: 'Move left' })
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
      listMenu('In progress');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move right' }));
      expect((await screen.findByRole('alert')).textContent).toContain(
        'The list couldn’t be moved.',
      );
      expect(
        screen
          .getAllByRole('heading', { level: 2, hidden: true })
          .map((heading) => heading.textContent),
      ).toEqual(['To do', 'In progress', 'Done']);
    });

    it('reports a failed status change in a toast', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'PATCH /lists/l2': new TypeError('Failed to fetch'),
      });
      listMenu('In progress');
      fireEvent.click(screen.getByRole('menuitem', { name: /^Status/ }));
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }));
      expect(
        await screen.findByText('The list’s status couldn’t be changed.'),
      ).toBeTruthy();
    });

    describe('color', () => {
      const pick = (name: string) => {
        fireEvent.click(screen.getByRole('menuitem', { name: /^Color/ }));
        fireEvent.click(screen.getByRole('menuitemradio', { name }));
      };
      const patches = () =>
        api.mock.calls.filter(([, init]) => init?.method === 'PATCH');

      it('shows the color at once, sending quick changes one at a time', async () => {
        await showBoard();
        api.mockImplementation((path: string, init?: { method?: string }) => {
          if (path === '/auth/me') return Promise.resolve(user);
          if (init?.method === 'PATCH') return new Promise(() => {});
          return Promise.resolve(board);
        });
        listMenu('In progress');
        pick('Blue');
        pick('Green');
        await waitFor(() =>
          expect(api).toHaveBeenCalledWith('/lists/l2', {
            method: 'PATCH',
            body: { color: 'BLUE' },
          }),
        );
        fireEvent.click(screen.getByRole('menuitem', { name: /^Color/ }));
        expect(
          screen
            .getByRole('menuitemradio', { name: 'Green' })
            .getAttribute('aria-checked'),
        ).toBe('true');
        expect(patches()).toHaveLength(1);
      });

      it('sends nothing for the color it already has', async () => {
        await showBoard();
        answer({ '/auth/me': user, '/boards/b1': board });
        listMenu('In progress');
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
        listMenu('In progress');
        pick('Blue');
        expect(
          await screen.findByText('The list’s color couldn’t be changed.'),
        ).toBeTruthy();
      });

      const failColor = async () => {
        await showBoard();
        answer({
          '/auth/me': user,
          '/boards/b1': board,
          'PATCH /lists/l2': new TypeError('Failed to fetch'),
        });
        listMenu('In progress');
        pick('Blue');
        await screen.findByText('The list’s color couldn’t be changed.');
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      };
      const retry = () =>
        fireEvent.click(
          screen.getByRole('button', { name: 'Retry', hidden: true }),
        );
      const colorPatches = (listId: string) =>
        patches().filter(([path]) => path === `/lists/${listId}`);

      it('sends the color again from the toast', async () => {
        await failColor();
        answer({
          '/auth/me': user,
          '/boards/b1': board,
          'PATCH /lists/l2': {},
        });
        retry();
        await waitFor(() => expect(colorPatches('l2')).toHaveLength(2));
        expect(colorPatches('l2')[1][1]).toEqual({
          method: 'PATCH',
          body: { color: 'BLUE' },
        });
      });

      it('sends a retry after the colors already on their way', async () => {
        await failColor();
        let answerL1: (value: unknown) => void = () => {};
        api.mockImplementation((path: string, init?: { method?: string }) => {
          if (path === '/auth/me') return Promise.resolve(user);
          if (path === '/lists/l1' && init?.method === 'PATCH')
            return new Promise((resolve) => (answerL1 = resolve));
          if (init?.method === 'PATCH') return Promise.resolve({});
          return Promise.resolve(board);
        });
        listMenu('To do');
        pick('Green');
        await waitFor(() => expect(colorPatches('l1')).toHaveLength(1));
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        retry();
        expect(colorPatches('l2')).toHaveLength(1);
        answerL1({});
        await waitFor(() => expect(colorPatches('l2')).toHaveLength(2));
      });
    });

    it('deletes an empty list at once', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'DELETE /lists/l3?onlyIfEmpty=true': {},
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      await waitFor(() =>
        expect(api).toHaveBeenCalledWith('/lists/l3?onlyIfEmpty=true', {
          method: 'DELETE',
        }),
      );
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('asks first when the list got cards elsewhere since', async () => {
      await showBoard();
      const [todo, doing, done] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': {
          ...board,
          lists: [todo, doing, { ...done, cards: todo!.cards }],
        },
        'DELETE /lists/l3?onlyIfEmpty=true': new ApiError(409, undefined),
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));

      const dialog = await screen.findByRole('alertdialog');
      expect(dialog.textContent).toContain('Its 3 cards, 1 of them archived');
    });

    it('leaves a confirmation already open on its own list', async () => {
      await showBoard();
      const [todo, doing, done] = board.lists;
      let refuse!: () => void;
      api.mockImplementation((path: string, init?: { method?: string }) => {
        if (init?.method === 'DELETE')
          return new Promise((_, reject) => {
            refuse = () => reject(new ApiError(409, undefined));
          });
        if (path === '/auth/me') return Promise.resolve(user);
        return Promise.resolve({
          ...board,
          lists: [todo, doing, { ...done, cards: todo!.cards }],
        });
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      await waitFor(() => expect(refuse).toBeDefined());
      listMenu('To do');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      const dialog = await screen.findByRole('alertdialog');

      refuse();

      await screen.findByText('The list couldn’t be deleted.');
      expect(dialog.textContent).toContain('To do');
      expect(dialog.textContent).not.toContain('Done');
    });

    it('asks first for a list with cards, archived ones counted', async () => {
      await showBoard();
      listMenu('To do');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(dialog.textContent).toContain('Its 3 cards, 1 of them archived');
      expect(api.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(
        false,
      );
    });

    it('reports a failed deletion of an empty list in a toast', async () => {
      await showBoard();
      answer({
        '/auth/me': user,
        '/boards/b1': board,
        'DELETE /lists/l3?onlyIfEmpty=true': new ApiError(500, undefined),
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      expect((await screen.findByRole('alert')).textContent).toContain(
        'The list couldn’t be deleted.',
      );
    });

    it('puts the focus on “Add a list” once an empty list is deleted', async () => {
      await showBoard();
      const [todo, doing] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [todo, doing] },
        'DELETE /lists/l3?onlyIfEmpty=true': {},
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Add a list' }),
        ),
      );
    });

    it('leaves the focus alone when someone else deletes a list', async () => {
      const { queryClient } = await showBoard();
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename…' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      act(() => (document.activeElement as HTMLElement).blur());
      act(() => {
        queryClient.setQueryData(['boards', 'b1'], {
          ...board,
          lists: board.lists.slice(0, 2),
        });
      });
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Done' })).toBeNull(),
      );
      expect(document.activeElement).toBe(document.body);
    });

    it('leaves the focus alone after a deletion made here, once it is done', async () => {
      const { queryClient } = await showBoard();
      const [todo, doing] = board.lists;
      const after = { ...board, lists: [todo, doing] };
      answer({
        '/auth/me': user,
        '/boards/b1': after,
        'DELETE /lists/l3?onlyIfEmpty=true': {},
      });
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      const search = screen.getByRole('searchbox', { hidden: true });
      act(() => search.focus());
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Done' })).toBeNull(),
      );
      expect(document.activeElement).toBe(search);
      act(() => search.blur());
      act(() => {
        queryClient.setQueryData(['boards', 'b1'], {
          ...after,
          lists: [todo, { ...doing!, title: 'Doing' }],
        });
      });
      await screen.findByRole('region', { name: 'Doing' });
      expect(document.activeElement).toBe(document.body);
    });

    it('puts the focus on “Add a list” once a list with cards is deleted', async () => {
      await showBoard();
      const [, doing, done] = board.lists;
      answer({
        '/auth/me': user,
        '/boards/b1': { ...board, lists: [doing, done] },
        'DELETE /lists/l1': {},
      });
      listMenu('To do');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete list' }));
      const dialog = await screen.findByRole('alertdialog');
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Delete list' }),
      );
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Add a list' }),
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
      listMenu('Done');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move left' }));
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
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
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
      screen.getByRole('button', { name: `Collapse list ${name}` }),
    );
  const strip = (name: string) =>
    screen.getByRole('button', { name: `Expand list ${name}` });

  it('collapses a list: its cards hidden, its count kept, the focus on its strip', async () => {
    await showBoard();
    collapse('To do');
    expect(cardTitles('To do')).toEqual([]);
    expect(listRegion('To do').textContent).toContain('2');
    expect(document.activeElement).toBe(strip('To do'));
    expect(cardTitles('In progress')).toEqual(['Gallery mockup']);
  });

  it('opens it again, the focus back on its button', async () => {
    await showBoard();
    collapse('To do');
    fireEvent.click(strip('To do'));
    expect(cardTitles('To do')).toEqual([
      'Send the quote',
      'Choose the web host',
    ]);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Collapse list To do' }),
    );
  });

  it('stays collapsed when the board is opened again in this browser', async () => {
    const { unmount } = await showBoard();
    collapse('In progress');
    unmount();
    await showBoard();
    expect(strip('In progress')).toBeTruthy();
  });

  it('counts the cards the filter shows', async () => {
    await showBoard();
    collapse('To do');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'quote' },
    });
    expect(listRegion('To do').textContent).toContain('1');
    expect(listRegion('To do').textContent).not.toContain('2');
  });

  it('closes the field opened to add a card as its list collapses', async () => {
    await showBoard();
    fireEvent.click(
      within(listRegion('To do')).getByRole('button', {
        name: /Add a card/,
      }),
    );
    collapse('To do');
    fireEvent.click(strip('To do'));
    expect(within(listRegion('To do')).queryByRole('textbox')).toBeNull();
  });
});

describe('BoardPage, drag and drop', () => {
  const live = () =>
    document.querySelector('[id^="DndLiveRegion"]')?.textContent;

  it('says a card can be dragged, and how', async () => {
    await showBoard();
    const card = screen.getByRole('link', { name: 'Send the quote' });
    expect(card.getAttribute('aria-roledescription')).toBe('draggable card');
    const help = document.getElementById(
      card.getAttribute('aria-describedby') ?? '',
    );
    expect(help?.textContent).toBe(
      'To move the card, press Space, then the arrow keys; Space to drop it, Escape to cancel.',
    );
  });

  it('picks a card up with Space, not with Enter (which opens it)', async () => {
    await showBoard();
    const card = screen.getByRole('link', { name: 'Send the quote' });
    card.focus();
    fireEvent.keyDown(card, { code: 'Enter', key: 'Enter' });
    expect(live()).toBeFalsy();
    fireEvent.keyDown(card, { code: 'Space', key: ' ' });
    // Picked up, then over its own place.
    await waitFor(() =>
      expect(live()).toMatch(
        /^(Picked up card Send the quote\.|Card Send the quote: To do)/,
      ),
    );
    fireEvent.keyDown(card, { code: 'Escape', key: 'Escape' });
    await waitFor(() => expect(live()).toBe('Move canceled.'));
    expect(api.mock.calls.map(([path]) => path)).not.toContain('/cards/c1');
  });

  it('does not pick a list up with Space on its “…” button', async () => {
    await showBoard();
    const [button] = screen.getAllByRole('button', {
      name: /Actions for list/,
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
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog', {
      name: 'Send the quote',
    });
    expect(modal.textContent).toContain('In list To do');
    expect(
      within(modal)
        .getAllByRole('button')
        .map((button) =>
          button.getAttribute('aria-labelledby') ? button.textContent : null,
        )
        .filter(Boolean),
    ).toEqual(['High', 'No due date', 'To do']);
    expect(push).toHaveBeenCalledWith(null, '', '/boards/b1?card=c1');
  });

  it('closes with Escape, going back, and gives the focus back to the card', async () => {
    await showBoard();
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(back).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(cardLink('Send the quote')),
    );
  });

  it('opens an archived card from its link, saying it is archived', async () => {
    search = 'card=c3';
    answer({ '/auth/me': user, '/boards/b1': board });
    renderIntl(<BoardPage id="b1" />);
    const modal = await screen.findByRole('dialog', { name: 'Old idea' });
    expect(modal.textContent).toContain('This card is archived.');
  });

  it('cleans a link to a card that does not exist, and says so', async () => {
    search = 'card=inconnue';
    await showBoard();
    await screen.findByText('This card no longer exists.');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/boards/b1');
  });

  it('waits for a fresh board before saying a linked card is gone', async () => {
    search = 'card=c99';
    const fresh = {
      ...board,
      lists: board.lists.map((l) =>
        l.id === 'l3'
          ? { ...l, cards: [{ ...card('l3', 'Brand new card'), id: 'c99' }] }
          : l,
      ),
    };
    answer({ '/auth/me': user, '/boards/b1': fresh });
    renderIntl(<BoardPage id="b1" />, 'en', {}, (queryClient) => {
      queryClient.setQueryData(ME_KEY, user);
      queryClient.setQueryData(['boards', 'b1'], board);
    });
    await screen.findByRole('dialog', { name: 'Brand new card' });
    expect(screen.queryByText('This card no longer exists.')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('closes when the card is deleted elsewhere while open', async () => {
    search = 'card=c4';
    answer({ '/auth/me': user, '/boards/b1': board });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('dialog', { name: 'Gallery mockup' });
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        lists: board.lists.map((l) => ({
          ...l,
          cards: l.cards.filter((c) => (c as { id: string }).id !== 'c4'),
        })),
      });
    });
    await screen.findByText('This card no longer exists.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps a description being written when the card leaves the board, then closes once saved', async () => {
    search = 'card=c4';
    const described = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) => ({
          ...(c as object),
          description: richDoc('Quote'),
        })),
      })),
    };
    answer({ '/auth/me': user, '/boards/b1': described });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    const modal = await screen.findByRole('dialog', { name: 'Gallery mockup' });
    fireEvent.click(within(modal).getByRole('button', { name: 'Edit' }));
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('role')).toBe('textbox'),
    );
    const without = {
      ...board,
      lists: board.lists.map((l) => ({
        ...l,
        cards: l.cards.filter((c) => (c as { id: string }).id !== 'c4'),
      })),
    };
    answer({
      '/auth/me': user,
      '/boards/b1': without,
      'PATCH /cards/c4': {},
    });
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], without);
    });
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Gallery mockup' })).toBeNull(),
    );
    expect(screen.getByRole('textbox', { name: 'Description' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        '/cards/c4',
        expect.objectContaining({ method: 'PATCH' }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('puts the focus on the modal itself, not in the title', async () => {
    await showBoard();
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    await waitFor(() => expect(document.activeElement).toBe(modal));
  });

  it('keeps the modal open on Escape in a changed title, which it undoes', async () => {
    await showBoard();
    fireEvent.click(cardLink('Send the quote'));
    const title = await screen.findByRole('textbox', {
      name: 'Card title',
    });
    title.focus();
    fireEvent.change(title, { target: { value: 'Other' } });
    fireEvent.keyDown(title, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeDefined();
    expect((title as HTMLTextAreaElement).value).toBe('Send the quote');
    fireEvent.keyDown(title, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the modal open when a new priority takes the card out of the filter', async () => {
    await showBoard();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Priority' })).getByRole(
        'button',
        { name: 'High' },
      ),
    );
    fireEvent.click(cardLink('Send the quote'));
    await screen.findByRole('dialog', { name: 'Send the quote' });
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
    fireEvent.keyDown(screen.getByRole('button', { name: /^Priority/ }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Low' }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /^Priority/ }).textContent,
      ).toContain('Low'),
    );
    expect(
      screen.getByRole('dialog', { name: 'Send the quote' }),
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
      title: 'Accounts 2026',
      description: null,
      createdAt: '2026-12-03T10:00:00.000Z',
      lists: [list('l9', 'To sort', [])],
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    await screen.findByRole('dialog');
    fireEvent.keyDown(screen.getByRole('button', { name: /^List/ }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Other board…' }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Accounts 2026' }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'To sort' }));
    await screen.findByText('Card moved to Accounts 2026 · To sort');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('This card no longer exists.')).toBeNull();
  });

  it('checks a checklist item at once, on the board too, before the API answers', async () => {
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
                    text: 'Review the quote',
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    const box = within(modal).getByRole('checkbox', {
      name: 'Review the quote',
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Archive' }));
    await within(modal).findByText('This card is archived.');
    expect(api).toHaveBeenCalledWith('/cards/c1', {
      method: 'PATCH',
      body: { archived: true },
    });
    expect(within(modal).queryByRole('button', { name: 'Archive' })).toBeNull();
    fireEvent.click(
      within(modal).getAllByRole('button', { name: 'Restore' })[0]!,
    );
    await waitFor(() =>
      expect(within(modal).queryByText('This card is archived.')).toBeNull(),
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Archive' }));
    await within(modal).findByText('This card is archived.');
  });

  it('still says a card is gone once its own deletion has failed', async () => {
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'DELETE')
        return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(board);
    });
    const { queryClient } = renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Delete the card' }),
    );
    await screen.findByText('The card couldn’t be deleted.');
    act(() => {
      queryClient.setQueryData(['boards', 'b1'], {
        ...board,
        lists: board.lists.map((l) => ({
          ...l,
          cards: l.cards.filter((c) => (c as { id: string }).id !== 'c1'),
        })),
      });
    });
    await screen.findByText('This card no longer exists.');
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(cardLink('Send the quote'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Delete the card' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('This card no longer exists.')).toBeNull();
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
      '/boards/b1': { ...board, lists: [list('l1', 'To do', [])] },
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    expect(archivesButton().textContent).toBe('Archives');
  });

  it('restores a card at once, before the API answers', async () => {
    api.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === '/auth/me') return Promise.resolve(user);
      if (init?.method === 'PATCH') return new Promise(() => {});
      return Promise.resolve(board);
    });
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(archivesButton());
    fireEvent.click(within(drawer()).getByRole('button', { name: /^Restore/ }));
    await waitFor(() => expect(drawer().textContent).not.toContain('Old idea'));
  });

  it('opens the archives, then gives the focus back to its button', async () => {
    await showBoard();
    const button = archivesButton();
    button.focus();
    fireEvent.click(button);
    expect(drawer().textContent).toContain('Old idea');
    fireEvent.keyDown(drawer(), { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /^Archives/ })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('opens a card over the archives, and comes back to it', async () => {
    await showBoard();
    fireEvent.click(archivesButton());
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Old idea' }));
    expect(push).toHaveBeenCalledWith(null, '', '/boards/b1?card=c3');
    const modal = await screen.findByRole('dialog', { name: 'Old idea' });
    expect(drawer().textContent).toContain('Old idea');
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Old idea' })).toBeNull(),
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
    await screen.findByRole('heading', { level: 1, name: 'Studio website' });
    fireEvent.click(archivesButton());
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Old idea' }));
    const modal = await screen.findByRole('dialog', { name: 'Old idea' });
    fireEvent.click(
      within(modal).getAllByRole('button', { name: 'Restore' })[0]!,
    );
    await waitFor(() =>
      expect(within(modal).queryByText('This card is archived.')).toBeNull(),
    );
    fireEvent.keyDown(modal, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Old idea' })).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        drawer().querySelector('[data-archives-title]'),
      ),
    );
  });
});
