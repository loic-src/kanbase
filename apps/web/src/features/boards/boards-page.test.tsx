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
  icon: 'board',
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
    fireEvent.change(screen.getByLabelText('Titre du tableau'), {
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
});
