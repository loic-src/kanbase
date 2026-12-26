import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { keepInvitation } from '../sharing/invitation-store';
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
  email: 'camille@example.com',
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
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('shows no form while checking a session, then moves on when signed in', async () => {
    api.mockResolvedValue(user);
    renderIntl(<LoginScreen next="/boards/42" hasSession />);

    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards/42'));
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('shows the form when the session cookie is stale', async () => {
    api.mockRejectedValue(new ApiError(401, undefined));
    renderIntl(<LoginScreen next="/boards" hasSession />);

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('on the way to an invitation', () => {
  beforeEach(() => {
    keepInvitation({ token: 'abc_123', email: 'grace@example.com' });
  });
  const email = () =>
    (screen.getByLabelText('Email') as HTMLInputElement).value;

  it.each([
    ['sign in', LoginScreen, 'Create an account', '/signup'],
    ['sign up', SignUpScreen, 'Sign in', '/login'],
  ])(
    '%s: the invited address filled in, the way kept to the other page',
    (_, Screen, other, path) => {
      renderIntl(<Screen next="/invitation" hasSession={false} />);
      expect(email()).toBe('grace@example.com');
      expect(
        screen.getByRole('link', { name: other }).getAttribute('href'),
      ).toBe(`${path}?next=%2Finvitation`);
    },
  );

  it('sends an address that has an account to sign in, then back', async () => {
    api.mockRejectedValue(new ApiError(409, undefined));
    renderIntl(<SignUpScreen next="/invitation" hasSession={false} />);
    for (const [label, value] of [
      ['First name', 'Grace'],
      ['Last name', 'Hopper'],
      ['Password', 'correct-horse'],
    ])
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));
    await screen.findByText(/already exists/);
    for (const link of screen.getAllByRole('link', { name: 'Sign in' }))
      expect(link.getAttribute('href')).toBe('/login?next=%2Finvitation');
  });

  // A new account could not open it: "not found" would be its first page.
  it('does not lead a new account to the board asked for', () => {
    renderIntl(<LoginScreen next="/boards/b1" hasSession={false} />);
    expect(
      screen
        .getByRole('link', { name: 'Create an account' })
        .getAttribute('href'),
    ).toBe('/signup');
  });

  it('fills nothing in when going elsewhere', () => {
    renderIntl(<LoginScreen next="/boards" hasSession={false} />);
    expect(email()).toBe('');
  });
});

describe('SignUpScreen', () => {
  it('shows no form while checking a session', () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<SignUpScreen next="/boards" hasSession />);
    expect(
      screen.queryByRole('button', { name: 'Create my account' }),
    ).toBeNull();
  });

  it('shows the form at once without a session cookie', () => {
    renderIntl(<SignUpScreen next="/boards" hasSession={false} />);
    expect(
      screen.getByRole('button', { name: 'Create my account' }),
    ).toBeTruthy();
  });
});
