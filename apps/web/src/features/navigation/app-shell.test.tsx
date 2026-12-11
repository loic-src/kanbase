import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { AppShell, SIDEBAR_KEY } from './app-shell';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/boards/b1' }));
const api = vi.mocked(apiFetch);

const camille = {
  id: 'u1',
  email: 'camille@exemple.fr',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};
const boards = [
  {
    id: 'b1',
    title: 'Site du studio photo',
    description: null,
    color: 'TURQUOISE',
    createdAt: '2026-11-04T10:00:00.000Z',
  },
];

function render({ signedIn = true } = {}) {
  api.mockImplementation((path: string) => {
    if (path === '/auth/me' && signedIn) return Promise.resolve(camille);
    if (path === '/boards') return Promise.resolve(boards);
    return new Promise(() => {
      // Still on its way.
    });
  });
  return renderIntl(
    <AppShell>
      <h1>Site du studio photo</h1>
    </AppShell>,
  );
}

const sidebar = () => screen.findByRole('navigation', { name: 'Navigation' });

beforeEach(() => {
  api.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
});

describe('AppShell', () => {
  it('shows the page alone until the user is known', () => {
    render({ signedIn: false });
    expect(screen.getByRole('heading', { name: 'Site du studio photo' }));
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the sidebar beside the page, nothing to unfold', async () => {
    render();
    const nav = await sidebar();
    expect(
      await within(nav).findByRole('link', { name: 'Site du studio photo' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Déplier la barre latérale' }),
    ).toBeNull();
  });

  it('collapses and unfolds, the choice kept, the focus on the other button', async () => {
    render();
    await sidebar();
    const collapse = screen.getByRole('button', {
      name: 'Replier la barre latérale',
    });
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(collapse);
    const rail = await sidebar();
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('collapsed');
    const expand = within(rail).getByRole('button', {
      name: 'Déplier la barre latérale',
    });
    expect(
      (await within(rail).findByRole('link', { name: 'Site du studio photo' }))
        .textContent,
    ).toBe('SS');
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(document.activeElement).toBe(expand));

    fireEvent.click(expand);
    expect(
      await within(await sidebar()).findByRole('link', {
        name: /^Mes tableaux/,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Déplier la barre latérale' }),
    ).toBeNull();
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('open');
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Replier la barre latérale' }),
      ),
    );
  });

  it('starts collapsed when it was left so', async () => {
    localStorage.setItem(SIDEBAR_KEY, 'collapsed');
    render();
    const rail = await sidebar();
    expect(
      within(rail).getByRole('button', { name: 'Déplier la barre latérale' }),
    ).toBeTruthy();
    expect(
      within(rail).queryByRole('button', { name: 'Replier la barre latérale' }),
    ).toBeNull();
  });

  it('opens the menu on a phone, closed once a board is chosen', async () => {
    render();
    const menu = await screen.findByRole('button', { name: 'Ouvrir le menu' });
    fireEvent.click(menu);
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    fireEvent.click(
      await within(dialog).findByRole('link', {
        name: 'Site du studio photo',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('closes the phone menu with its button', async () => {
    render();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir le menu' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Fermer le menu' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the phone menu open on Escape in its search', async () => {
    render();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir le menu' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Rechercher un tableau' }),
    );
    fireEvent.keyDown(within(dialog).getByRole('searchbox'), {
      key: 'Escape',
    });
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy();
    expect(within(dialog).queryByRole('searchbox')).toBeNull();
  });
});
