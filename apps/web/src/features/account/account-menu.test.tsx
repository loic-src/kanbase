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
  email: 'camille.martin@example.com',
  emailVerified: true,
  pendingEmail: null,
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};

function open(name = 'Account of Camille Martin') {
  fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'Enter' });
}

beforeEach(() => {
  api.mockReset();
  changeLocale.mockReset();
  vi.mocked(useChangeLocale).mockReturnValue(changeLocale);
  stubMatchMedia(false);
});

describe('AccountMenu', () => {
  it('shows the initials, the name and the email on a button named after the user', () => {
    renderIntl(<AccountMenu user={camille} />);
    const button = screen.getByRole('button', {
      name: 'Account of Camille Martin',
    });
    expect(button.textContent).toBe(
      'CMCamille Martincamille.martin@example.com',
    );
  });

  it('shows the avatar alone when compact, opening the same menu', async () => {
    renderIntl(
      <TooltipProvider>
        <AccountMenu user={camille} compact />
      </TooltipProvider>,
    );
    const button = screen.getByRole('button', {
      name: 'Account of Camille Martin',
    });
    expect(button.textContent).toBe('CM');
    open();
    expect(
      await screen.findByRole('menuitem', { name: 'My account' }),
    ).toBeTruthy();
  });

  it('shows the email alone for an account without names', () => {
    renderIntl(
      <AccountMenu
        user={{
          ...camille,
          firstName: '',
          lastName: '',
          email: 'zoe@example.com',
        }}
      />,
    );
    const button = screen.getByRole('button', {
      name: 'Account of zoe@example.com',
    });
    expect(button.textContent).toBe('Zzoe@example.com');
  });

  it('leads to the account page, saying so when followed', () => {
    const onNavigate = vi.fn();
    renderIntl(<AccountMenu user={camille} onNavigate={onNavigate} />);
    open();
    const link = screen.getByRole('menuitem', { name: 'My account' });
    expect(link.getAttribute('href')).toBe('/account');
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it('follows the system theme until another is chosen, from its own step', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    const row = screen.getByRole('menuitem', { name: /Theme/ });
    expect(row.textContent).toContain('System');

    fireEvent.click(row);
    const system = screen.getByRole('menuitemradio', { name: 'System' });
    expect(system.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(system);

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(localStorage.getItem('kanbase-theme')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    // Back on the main menu, still open, the focus on the line just changed.
    const theme = screen.getByRole('menuitem', { name: /Theme/ });
    expect(theme.textContent).toContain('Dark');
    expect(document.activeElement).toBe(theme);
  });

  it('switches the language from its own step', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    const row = screen.getByRole('menuitem', { name: /Language/ });
    expect(row.textContent).toContain('English');

    fireEvent.click(row);
    expect(screen.getByRole('menuitem', { name: 'Back' })).toBeTruthy();
    const english = screen.getByRole('menuitemradio', { name: 'English' });
    expect(english.getAttribute('aria-checked')).toBe('true');
    expect(english.getAttribute('lang')).toBe('en');
    const french = screen.getByRole('menuitemradio', { name: 'Français' });
    expect(french.getAttribute('lang')).toBe('fr');

    fireEvent.click(french);
    expect(changeLocale).toHaveBeenCalledWith('fr');
    // Back on the main menu, still open, to see it change at once.
    expect(
      screen.queryByRole('menuitemradio', { name: 'Français' }),
    ).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeTruthy();
  });

  it('puts the focus on the chosen language, then back on Language', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemradio', { name: 'English' }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Back' }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: /Language/ }),
    );
  });

  it('puts the focus back on Language after choosing a language', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Français' }));
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: /Language/ }),
    );
  });

  it('comes back from the language step', () => {
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Back' }));
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeTruthy();
  });

  it('signs out', async () => {
    api.mockResolvedValue(undefined);
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/auth/logout', { method: 'POST' }),
    );
  });

  it('says so in a toast when signing out fails for lack of network, with Retry', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    renderIntl(<AccountMenu user={camille} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await screen.findByText('Couldn’t sign out.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(
        api.mock.calls.filter(([path]) => path === '/auth/logout'),
      ).toHaveLength(2),
    );
  });
});
