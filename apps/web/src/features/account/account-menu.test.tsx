import type { User } from '@kanbase/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useChangeLocale } from '../../i18n/locale-provider';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { TooltipProvider } from '../../components/ui/tooltip';
import { AccountMenu } from './account-menu';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../lib/navigate', () => ({ hardNavigate: vi.fn() }));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));

const api = vi.mocked(apiFetch);
const changeLocale = vi.fn();

const camille: User = {
  id: 'u1',
  email: 'camille.martin@exemple.fr',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};

function open(name = 'Compte de Camille Martin') {
  fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'Enter' });
}

beforeEach(() => {
  api.mockReset();
  changeLocale.mockReset();
  vi.mocked(useChangeLocale).mockReturnValue(changeLocale);
  stubMatchMedia(false);
});

describe('AccountMenu', () => {
  it('shows the initials on a button named after the user', () => {
    renderIntl(<AccountMenu user={camille} />);
    const button = screen.getByRole('button', {
      name: 'Compte de Camille Martin',
    });
    expect(button.textContent).toContain('CM');
  });

  it('shows the avatar alone when compact, opening the same menu', async () => {
    renderIntl(
      <TooltipProvider>
        <AccountMenu user={camille} compact />
      </TooltipProvider>,
    );
    const button = screen.getByRole('button', {
      name: 'Compte de Camille Martin',
    });
    expect(button.textContent).toBe('CM');
    open();
    expect(await screen.findByText('camille.martin@exemple.fr')).toBeTruthy();
  });

  it('uses the email for an account without names', () => {
    renderIntl(
      <AccountMenu
        user={{ ...camille, firstName: '', lastName: '', email: 'zoe@x.fr' }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Compte de zoe@x.fr' });
    expect(button.textContent).toContain('Z');
  });

  it('shows who is signed in', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    const menu = screen.getByRole('menu');
    expect(menu.textContent).toContain('Camille Martin');
    expect(menu.textContent).toContain('camille.martin@exemple.fr');
  });

  it('follows the system theme until another is chosen', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    expect(
      screen
        .getByRole('menuitemradio', { name: 'Système' })
        .getAttribute('aria-checked'),
    ).toBe('true');

    // A segmented control: the chosen option is raised, without a check.
    expect(
      screen
        .getByRole('menuitemradio', { name: 'Système' })
        .querySelector('svg'),
    ).toBeNull();

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Sombre' }));

    expect(localStorage.getItem('kanbase-theme')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('switches the language from its own step', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    const row = screen.getByRole('menuitem', { name: /Langue/ });
    expect(row.textContent).toContain('Français');

    fireEvent.click(row);
    expect(screen.getByRole('menuitem', { name: 'Retour' })).toBeTruthy();
    const french = screen.getByRole('menuitemradio', { name: 'Français' });
    expect(french.getAttribute('aria-checked')).toBe('true');
    expect(french.getAttribute('lang')).toBe('fr');
    const english = screen.getByRole('menuitemradio', { name: 'English' });
    expect(english.getAttribute('lang')).toBe('en');

    fireEvent.click(english);
    expect(changeLocale).toHaveBeenCalledWith('en');
    // Back on the main menu, still open, to see it change at once.
    expect(screen.queryByRole('menuitemradio', { name: 'English' })).toBeNull();
    expect(
      screen.getByRole('menuitem', { name: 'Se déconnecter' }),
    ).toBeTruthy();
  });

  it('puts the focus on the chosen language, then back on Langue', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Langue/ }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemradio', { name: 'Français' }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Retour' }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: /Langue/ }),
    );
  });

  it('puts the focus back on Langue after choosing a language', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Langue/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'English' }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: /Langue/ }),
    );
  });

  it('comes back from the language step', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Langue/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Retour' }));
    expect(
      screen.getByRole('menuitem', { name: 'Se déconnecter' }),
    ).toBeTruthy();
  });

  it('signs out', async () => {
    api.mockResolvedValue(undefined);
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Se déconnecter' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/auth/logout', { method: 'POST' }),
    );
  });

  it('says so in a toast when signing out fails for lack of network, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Se déconnecter' }));
    await screen.findByText('La déconnexion n’a pas abouti.');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() =>
      expect(
        api.mock.calls.filter(([path]) => path === '/auth/logout'),
      ).toHaveLength(2),
    );
  });
});
