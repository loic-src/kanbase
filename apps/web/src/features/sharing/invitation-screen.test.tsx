import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { hardNavigate } from '../../lib/navigate';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { InvitationScreen } from './invitation-screen';
import { keepInvitation, keptInvitation } from './invitation-store';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../lib/navigate', () => ({ hardNavigate: vi.fn() }));
const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
const api = vi.mocked(apiFetch);

const GRACE = 'grace@example.com';
const link = {
  email: GRACE,
  boardTitle: 'Launch',
  invitedBy: 'ada@example.com',
  joined: false,
};
const user = (email: string) => ({
  id: 'u1',
  email,
  emailVerified: false,
  pendingEmail: null,
  firstName: 'Grace',
  lastName: 'Hopper',
  createdAt: '2026-12-01T10:00:00.000Z',
});

/** Answers each path; an Error rejects; an absent path never answers. */
function answer(byPath: Record<string, unknown>) {
  api.mockImplementation((path: string) => {
    if (!(path in byPath)) return new Promise(() => {});
    const value = byPath[path];
    return value instanceof Error
      ? Promise.reject(value)
      : Promise.resolve(value);
  });
}
const button = (name: string) => screen.findByRole('button', { name });

beforeEach(() => {
  api.mockReset();
  replace.mockReset();
  vi.mocked(hardNavigate).mockReset();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/invitation#token=abc_123');
});

describe('InvitationScreen', () => {
  it('names the board and who invites, then joins and opens it', async () => {
    keepInvitation({ token: 'abc_123', email: GRACE });
    answer({
      '/auth/me': user(GRACE),
      '/invitations/link': link,
      '/invitations/link/accept': { boardId: 'b1' },
    });
    renderIntl(<InvitationScreen hasSession />);
    const join = await button('Join');
    expect(screen.getByText('Launch')).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();
    fireEvent.click(join);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards/b1'));
    expect(api).toHaveBeenCalledWith('/invitations/link/accept', {
      method: 'POST',
      body: { token: 'abc_123' },
    });
    expect(keptInvitation()).toBeNull();
    // Not "no longer valid" while the board opens.
    expect(screen.queryByRole('heading', { name: /no longer/ })).toBeNull();
  });

  it('signed out, offers to sign up or in, keeping the token out of the address', async () => {
    answer({ '/invitations/link': link });
    renderIntl(<InvitationScreen hasSession={false} />);
    const signUp = await screen.findByRole('link', {
      name: 'Create an account',
    });
    const signIn = screen.getByRole('link', { name: 'Sign in' });
    expect(signUp.getAttribute('href')).toBe('/signup?next=%2Finvitation');
    expect(signIn.getAttribute('href')).toBe('/login?next=%2Finvitation');
    expect(screen.getByText(GRACE)).toBeTruthy();
    signIn.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(signIn);
    expect(keptInvitation()).toEqual({ token: 'abc_123', email: GRACE });
  });

  it('comes back to the invitation once signed in, without its token in the address', async () => {
    window.history.replaceState(null, '', '/invitation');
    keepInvitation({ token: 'kept_1', email: GRACE });
    answer({ '/auth/me': user(GRACE), '/invitations/link': link });
    renderIntl(<InvitationScreen hasSession />);
    await button('Join');
    expect(api).toHaveBeenCalledWith(
      '/invitations/link',
      expect.objectContaining({ body: { token: 'kept_1' } }),
    );
  });

  it('treats a stale session as signed out', async () => {
    answer({
      '/auth/me': new ApiError(401, undefined),
      '/invitations/link': link,
    });
    renderIntl(<InvitationScreen hasSession />);
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeTruthy();
  });

  it('forgets the user once their session has ended, so that signing in is possible', async () => {
    answer({
      '/auth/me': user(GRACE),
      '/invitations/link': link,
      '/invitations/link/accept': new ApiError(401, undefined),
    });
    const { queryClient } = renderIntl(<InvitationScreen hasSession />);
    fireEvent.click(await button('Join'));
    const signIn = await screen.findByRole('link', { name: 'Sign in' });
    answer({
      '/auth/me': new ApiError(401, undefined),
      '/invitations/link': link,
    });
    signIn.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(signIn);
    // The sign-in page would send a user it knows straight back here.
    expect(queryClient.getQueryData(ME_KEY)).toBeUndefined();
  });

  it('offers to switch account when signed in with another address', async () => {
    answer({
      '/auth/me': user('other@example.com'),
      '/invitations/link': link,
      '/auth/logout': undefined,
    });
    renderIntl(<InvitationScreen hasSession />);
    fireEvent.click(await button('Switch account'));
    await waitFor(() =>
      expect(hardNavigate).toHaveBeenCalledWith('/invitation'),
    );
    expect(screen.getByText('other@example.com')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(keptInvitation()?.token).toBe('abc_123');
  });

  it('opens the board of an invitation already accepted, without offering to decline', async () => {
    answer({
      '/auth/me': user('new-address@example.com'),
      '/invitations/link': { ...link, joined: true },
      '/invitations/link/accept': { boardId: 'b1' },
    });
    renderIntl(<InvitationScreen hasSession />);
    fireEvent.click(await button('Open the board'));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards/b1'));
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
  });

  it('declines without an account', async () => {
    answer({
      '/invitations/link': link,
      '/invitations/link/decline': undefined,
    });
    renderIntl(<InvitationScreen hasSession={false} />);
    fireEvent.click(await button('Decline'));
    await screen.findByRole('heading', { name: 'Invitation declined' });
  });

  it.each([
    ['opened', '#token=abc_123', { '/invitations/link': 400 }],
    ['without a token', '', {}],
  ])('says it is no longer valid: %s', async (_, hash, refused) => {
    window.history.replaceState(null, '', `/invitation${hash}`);
    answer(
      Object.fromEntries(
        Object.entries(refused).map(([path, status]) => [
          path,
          new ApiError(status, undefined),
        ]),
      ),
    );
    renderIntl(<InvitationScreen hasSession={false} />);
    await screen.findByRole('heading', { name: 'Invitation no longer valid' });
  });

  it('says so when it is canceled just before joining', async () => {
    answer({
      '/auth/me': user(GRACE),
      '/invitations/link': link,
      '/invitations/link/accept': new ApiError(400, undefined),
    });
    renderIntl(<InvitationScreen hasSession />);
    fireEvent.click(await button('Join'));
    await screen.findByRole('heading', { name: 'Invitation no longer valid' });
  });

  it('offers to sign in when the session ends just before joining', async () => {
    answer({
      '/auth/me': user(GRACE),
      '/invitations/link': link,
      '/invitations/link/accept': new ApiError(401, undefined),
    });
    renderIntl(<InvitationScreen hasSession />);
    fireEvent.click(await button('Join'));
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeTruthy();
  });

  it('retries a network failure, to open it then to join', async () => {
    answer({
      '/auth/me': user(GRACE),
      '/invitations/link': new TypeError('Failed to fetch'),
    });
    renderIntl(<InvitationScreen hasSession />);
    const again = await button('Try again');
    answer({
      '/invitations/link': link,
      '/invitations/link/accept': new TypeError('Failed to fetch'),
    });
    fireEvent.click(again);
    fireEvent.click(await button('Join'));
    await screen.findByText('You couldn’t join the board.');
    answer({ '/invitations/link/accept': { boardId: 'b1' } });
    fireEvent.click(await button('Retry'));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/boards/b1'));
  });
});
