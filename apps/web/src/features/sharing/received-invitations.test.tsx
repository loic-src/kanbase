import type { ReceivedInvitation } from '@kanbase/shared';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { keepInvitation, keptInvitation } from './invitation-store';
import { BoardsPage } from '../boards/boards-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/boards',
}));
const api = vi.mocked(apiFetch);

const user = {
  id: 'u1',
  email: 'camille@example.com',
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};
const invitation = (id: string, boardTitle: string): ReceivedInvitation => ({
  id,
  boardTitle,
  invitedBy: 'zoe@example.com',
  expiresAt: '2027-01-02T10:00:00.000Z',
});

let received: ReceivedInvitation[];
/** Answers to accept or decline. */
let reply: () => Promise<unknown>;

beforeEach(() => {
  push.mockReset();
  stubMatchMedia(false);
  localStorage.clear();
  sessionStorage.clear();
  received = [invitation('i1', 'Wedding'), invitation('i2', 'Festival')];
  reply = () => Promise.resolve({ boardId: 'b9' });
  api.mockReset();
  api.mockImplementation((path: string, init?: { method?: string }) => {
    if (init?.method === 'POST') return reply();
    if (path === '/auth/me') return Promise.resolve(user);
    if (path === '/invitations') return Promise.resolve(received);
    return Promise.resolve([]);
  });
});

const list = () => screen.findByRole('list', { name: 'Invitations' });
const rows = async () =>
  within(await list())
    .getAllByRole('listitem')
    .map((row) => row.querySelector('p')?.textContent);
const busy = (name: string) =>
  screen.queryByRole('button', { name })?.getAttribute('aria-busy');
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

describe('invitations received', () => {
  it('lists them, even without any board', async () => {
    renderIntl(<BoardsPage />);
    expect(await rows()).toEqual(['Wedding', 'Festival']);
    expect(screen.getAllByText(/zoe@example.com invites you/)).toHaveLength(2);
    expect(screen.getByText('Create your first board')).toBeTruthy();
  });

  it('shows the first three, and the others on demand', async () => {
    received = ['A', 'B', 'C', 'D', 'E'].map((title) =>
      invitation(title, title),
    );
    reply = () => {
      received = received.slice(1);
      return Promise.resolve();
    };
    renderIntl(<BoardsPage />);
    expect(await rows()).toEqual(['A', 'B', 'C']);
    await press('Show 2 more');
    expect(await rows()).toEqual(['A', 'B', 'C', 'D', 'E']);
    await press('Show less');
    expect(await rows()).toEqual(['A', 'B', 'C']);

    // One answered makes room for the next.
    await press('Decline “A”');
    await waitFor(async () => expect(await rows()).toEqual(['B', 'C', 'D']));
    await press('Decline “B”');
    await waitFor(async () => expect(await rows()).toEqual(['C', 'D', 'E']));
    expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
  });

  it('joins the board and opens it', async () => {
    renderIntl(<BoardsPage />);
    reply = () => {
      received = received.slice(1);
      return Promise.resolve({ boardId: 'b9' });
    };
    await press('Join “Wedding”');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/boards/b9'));
    // Still there, busy, until the board shows.
    await waitFor(() =>
      expect(
        api.mock.calls.filter(([path]) => path === '/invitations'),
      ).toHaveLength(2),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(busy('Join “Wedding”')).toBe('true');
    expect(api).toHaveBeenCalledWith('/invitations/i1/accept', {
      method: 'POST',
    });
  });

  it('removes a declined one at once', async () => {
    reply = () => new Promise(() => {});
    renderIntl(<BoardsPage />);
    await press('Decline “Wedding”');
    await waitFor(async () => expect(await rows()).toEqual(['Festival']));
    expect(api).toHaveBeenCalledWith('/invitations/i1/decline', {
      method: 'POST',
    });
  });

  it('puts it back when declining fails, and offers to retry', async () => {
    reply = () => Promise.reject(new TypeError('Failed to fetch'));
    renderIntl(<BoardsPage />);
    await press('Decline “Wedding”');
    expect(
      await screen.findByText('The invitation couldn’t be declined.'),
    ).toBeTruthy();
    expect(await rows()).toEqual(['Wedding', 'Festival']);

    reply = () => {
      received = received.slice(1);
      return Promise.resolve();
    };
    await press('Retry');
    await waitFor(async () => expect(await rows()).toEqual(['Festival']));
  });

  it('drops one canceled meanwhile', async () => {
    renderIntl(<BoardsPage />);
    await list();
    reply = () => {
      received = received.slice(1);
      return Promise.reject(new ApiError(404, undefined));
    };
    await press('Join “Wedding”');
    expect(
      await screen.findByText('This invitation is no longer valid.'),
    ).toBeTruthy();
    await waitFor(async () => expect(await rows()).toEqual(['Festival']));
    expect(push).not.toHaveBeenCalled();
  });

  it('asks for them again when the tab is shown again', async () => {
    received = [];
    renderIntl(<BoardsPage />, 'en', {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    });
    await screen.findByText('Create your first board');
    received = [invitation('i3', 'New one')];
    act(() => void window.dispatchEvent(new Event('visibilitychange')));
    expect(await rows()).toEqual(['New one']);
  });

  describe('while the page stays open', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    it('shows one that arrives, within 30 seconds', async () => {
      received = [];
      renderIntl(<BoardsPage />);
      await wait(100);
      received = [invitation('i3', 'New one')];
      await wait(30_000);
      expect(screen.getByText('New one')).toBeTruthy();
    });

    it('does not bring back one being declined', async () => {
      renderIntl(<BoardsPage />);
      await wait(100);
      reply = () => new Promise(() => {});
      fireEvent.click(
        screen.getByRole('button', { name: 'Decline “Wedding”' }),
      );
      await wait(60_000);
      expect(screen.queryByText('Wedding')).toBeNull();
      expect(screen.getByText('Festival')).toBeTruthy();
    });
  });
});

describe('the invitation a new account came from', () => {
  // The address is not confirmed: the API lists no invitation.
  let verified: boolean;
  let email: string;
  let answers: Record<string, () => Promise<unknown>>;

  beforeEach(() => {
    verified = false;
    email = 'camille@example.com';
    received = [];
    answers = {
      '/invitations/link': () =>
        Promise.resolve({
          email: 'camille@example.com',
          boardTitle: 'Launch',
          invitedBy: 'ada@example.com',
          joined: false,
        }),
      '/invitations/link/accept': () => Promise.resolve({ boardId: 'b7' }),
      '/invitations/link/decline': () => Promise.resolve(),
    };
    keepInvitation({ token: 'abc_123', email: 'camille@example.com' });
    api.mockImplementation((path: string) => {
      if (path in answers) return answers[path]!();
      if (path === '/auth/me')
        return Promise.resolve({ ...user, email, emailVerified: verified });
      return Promise.resolve(path === '/invitations' ? received : []);
    });
  });

  it('shows it although the address is not confirmed, and joins', async () => {
    renderIntl(<BoardsPage />);
    expect(await rows()).toEqual(['Launch']);
    await press('Join “Launch”');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/boards/b7'));
    expect(api).toHaveBeenCalledWith('/invitations/link/accept', {
      method: 'POST',
      body: { token: 'abc_123' },
    });
    expect(keptInvitation()).toBeNull();
    expect(busy('Join “Launch”')).toBe('true');
  });

  it('declines it at once; a failure puts it back', async () => {
    let refuse: (error: Error) => void;
    answers['/invitations/link/decline'] = () =>
      new Promise((_, reject) => (refuse = reject));
    renderIntl(<BoardsPage />);
    await press('Decline “Launch”');
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull(),
    );
    act(() => refuse(new TypeError('Failed to fetch')));
    expect(await rows()).toEqual(['Launch']);

    answers['/invitations/link/decline'] = () => Promise.resolve();
    await press('Retry');
    await waitFor(() => expect(keptInvitation()).toBeNull());
    expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull();
  });

  it('forgets one that is over', async () => {
    answers['/invitations/link'] = () =>
      Promise.reject(new ApiError(400, undefined));
    renderIntl(<BoardsPage />);
    await waitFor(() => expect(keptInvitation()).toBeNull());
    expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull();
  });

  it('says so when it was canceled just before joining', async () => {
    answers['/invitations/link/accept'] = () =>
      Promise.reject(new ApiError(400, undefined));
    renderIntl(<BoardsPage />);
    await press('Join “Launch”');
    expect(
      await screen.findByText('This invitation is no longer valid.'),
    ).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull();
  });

  it('does not show it twice once the address is confirmed', async () => {
    verified = true;
    received = [invitation('i1', 'Launch')];
    renderIntl(<BoardsPage />);
    expect(await rows()).toEqual(['Launch']);
    // The API lists it from now on: nothing to keep in the tab.
    expect(keptInvitation()).toBeNull();
  });

  it('forgets one already accepted', async () => {
    answers['/invitations/link'] = () =>
      Promise.resolve({
        email,
        boardTitle: 'Launch',
        invitedBy: 'ada@example.com',
        joined: true,
      });
    renderIntl(<BoardsPage />);
    await waitFor(() => expect(keptInvitation()).toBeNull());
  });

  it('does not show it to another account', async () => {
    email = 'other@example.com';
    renderIntl(<BoardsPage />);
    await screen.findByText('Create your first board');
    expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull();
    expect(api).not.toHaveBeenCalledWith(
      '/invitations/link',
      expect.anything(),
    );
  });
});
