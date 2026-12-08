import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { LoginScreen, SignUpScreen } from './auth-screens';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
const api = vi.mocked(apiFetch);

const user = {
  id: '1',
  email: 'camille@exemple.fr',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-08T00:00:00.000Z',
};

beforeEach(() => {
  api.mockReset();
  replace.mockReset();
});

describe('LoginScreen', () => {
  it('shows the form at once without a session cookie, asking nothing', () => {
    renderIntl(<LoginScreen next="/boards" hasSession={false} />);
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('shows no form while checking a session, then moves on when signed in', async () => {
    api.mockResolvedValue(user);
    renderIntl(<LoginScreen next="/boards/42" hasSession />);

    expect(screen.queryByRole('button', { name: 'Se connecter' })).toBeNull();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards/42'));
    expect(screen.queryByRole('button', { name: 'Se connecter' })).toBeNull();
  });

  it('shows the form when the session cookie is stale', async () => {
    api.mockRejectedValue(new ApiError(401, undefined));
    renderIntl(<LoginScreen next="/boards" hasSession />);

    expect(
      await screen.findByRole('button', { name: 'Se connecter' }),
    ).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('SignUpScreen', () => {
  it('shows no form while checking a session', () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<SignUpScreen next="/boards" hasSession />);
    expect(
      screen.queryByRole('button', { name: 'Créer mon compte' }),
    ).toBeNull();
  });

  it('shows the form at once without a session cookie', () => {
    renderIntl(<SignUpScreen next="/boards" hasSession={false} />);
    expect(
      screen.getByRole('button', { name: 'Créer mon compte' }),
    ).toBeTruthy();
  });
});
