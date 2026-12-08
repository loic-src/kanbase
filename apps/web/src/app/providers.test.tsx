import { useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLogout } from '../features/auth/session';
import { ApiError, apiFetch } from '../lib/api';
import { hardNavigate } from '../lib/navigate';
import { Providers } from './providers';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../lib/navigate', () => ({ hardNavigate: vi.fn() }));
const api = vi.mocked(apiFetch);
const navigate = vi.mocked(hardNavigate);

function Boards() {
  useQuery({ queryKey: ['boards'], queryFn: () => apiFetch('/boards') });
  return null;
}

function SignOut() {
  const logout = useLogout();
  return (
    <button type="button" onClick={() => logout.mutate()}>
      Se déconnecter
    </button>
  );
}

beforeEach(() => {
  api.mockReset();
  navigate.mockReset();
  window.history.replaceState(null, '', '/boards');
});
afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('Providers', () => {
  it('sends to sign in when the session is gone, then back here', async () => {
    api.mockRejectedValue(new ApiError(401, undefined));
    render(
      <Providers>
        <Boards />
      </Providers>,
    );
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/login?next=%2Fboards'),
    );
  });

  it('signs out to the sign-in page, even when the session had already expired', async () => {
    api.mockRejectedValue(new ApiError(401, undefined));
    render(
      <Providers>
        <SignOut />
      </Providers>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(navigate.mock.calls).toEqual([['/login']]);
  });

  it('signs out to the sign-in page', async () => {
    api.mockResolvedValue(undefined);
    render(
      <Providers>
        <SignOut />
      </Providers>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    await waitFor(() => expect(navigate.mock.calls).toEqual([['/login']]));
  });
});
