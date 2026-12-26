import type { BoardMember, BoardRole, Invitation } from '@kanbase/shared';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { focusManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { BoardPage } from '../board/board-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/boards/b1',
  useSearchParams: () => new URLSearchParams(),
}));
const api = vi.mocked(apiFetch);

const member = (
  id: string,
  firstName: string,
  role: BoardRole = 'EDITOR',
): BoardMember => ({
  id,
  firstName,
  lastName: 'Martin',
  email: `${firstName.toLowerCase()}@example.com`,
  role,
});
const pending = (id: string, email: string, expired = false): Invitation => ({
  id,
  email,
  createdAt: '2026-12-20T10:00:00.000Z',
  expiresAt: expired ? '2020-01-02T10:00:00.000Z' : '2999-01-02T10:00:00.000Z',
});

// What the API holds: a change also raises the board's version.
let me: { id: string; emailVerified: boolean };
let members: BoardMember[] | undefined;
let role: BoardRole | undefined;
let invitations: Invitation[];
let version: number;
/** Answers a change ("POST /…"), before it is made. */
let refuse: ((request: string) => unknown) | null;

const users = () => ({
  ...member(me.id, me.id === 'u1' ? 'Camille' : 'Lea'),
  emailVerified: me.emailVerified,
  pendingEmail: null,
  createdAt: '2026-12-01T10:00:00.000Z',
});

function change(method: string, path: string, body: unknown) {
  const refusal = refuse?.(`${method} ${path}`);
  if (refusal)
    return new Promise((_, reject) => setTimeout(reject, 30, refusal));
  version += 1;
  const id = path.split('/').at(-1);
  if (path.endsWith('/invitations')) {
    const { email } = body as { email: string };
    invitations = [...invitations, pending('i9', email)];
  } else if (path.includes('/invitations/') && method === 'DELETE')
    invitations = invitations.filter((invitation) => invitation.id !== id);
  else if (path.endsWith('/resend'))
    invitations = invitations.map((invitation) =>
      path.includes(invitation.id)
        ? pending(invitation.id, invitation.email)
        : invitation,
    );
  else members = members?.filter((other) => other.id !== id);
  return Promise.resolve();
}

beforeEach(() => {
  stubMatchMedia(false);
  localStorage.clear();
  me = { id: 'u1', emailVerified: true };
  members = [member('u1', 'Camille', 'OWNER'), member('u2', 'Lea')];
  role = 'OWNER';
  invitations = [];
  version = 1;
  refuse = null;
  api.mockReset();
  api.mockImplementation(
    (path: string, init?: { method?: string; body?: unknown }) => {
      if (init?.method) return change(init.method, path, init.body);
      if (path === '/auth/me') return Promise.resolve(users());
      if (path === '/boards/b1/version')
        return Promise.resolve({ version, live: true });
      if (path === '/boards/b1/invitations')
        return Promise.resolve(invitations);
      if (path === '/boards/b1')
        return Promise.resolve({
          id: 'b1',
          title: 'Website',
          description: null,
          color: 'TURQUOISE',
          createdAt: '2026-12-01T10:00:00.000Z',
          role,
          members,
          version,
          live: true,
          lists: [],
        });
      return Promise.resolve([]);
    },
  );
});
afterEach(() => focusManager.setFocused(undefined));

async function open(name = 'Share') {
  renderIntl(<BoardPage id="b1" />);
  fireEvent.click(await screen.findByRole('button', { name }));
  return screen.getByRole('dialog');
}
const field = () => screen.getByLabelText<HTMLInputElement>('Email');
const invite = (email: string) => {
  fireEvent.change(field(), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
};
const rows = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

describe('sharing a board, for its owner', () => {
  it('lists the members and the invitations not answered', async () => {
    invitations = [
      pending('i1', 'ines@example.com'),
      pending('i2', 'paul@example.com', true),
    ];
    const dialog = await open();
    expect(within(dialog).getByText('Share “Website”')).toBeTruthy();
    expect(rows('Members')).toEqual([
      'CMCamille Martin (you)camille@example.comOwner',
      'LMLea Martinlea@example.com',
    ]);
    await screen.findByText('ines@example.com');
    expect(rows('Invitations')).toEqual([
      'ines@example.comPending until Jan 2Resend',
      'paul@example.comExpiredResend',
    ]);
    // The owner cannot be removed.
    expect(
      within(dialog)
        .getAllByRole('button', { name: /^Remove/ })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Remove Lea Martin']);
  });

  it('invites, then is ready for another address', async () => {
    await open();
    invite('  ines@example.com ');
    expect(await screen.findByText('ines@example.com')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/boards/b1/invitations', {
      method: 'POST',
      body: { email: 'ines@example.com' },
    });
    await waitFor(() => expect(field().value).toBe(''));
    expect(document.activeElement).toBe(field());
  });

  // Bitwarden opens its menu over the dialog, above the members, on a lone
  // email field; it leaves alone one named like a search.
  it('asks for an address that password managers do not fill', async () => {
    await open();
    expect(field().name.split('-')).toContain('find');
    expect(field().dataset).toMatchObject({ '1pIgnore': '', lpignore: 'true' });
  });

  it('refuses an address that is not one', async () => {
    await open();
    invite('ines');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(api).not.toHaveBeenCalledWith(
      '/boards/b1/invitations',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it.each([
    [409, 'ALREADY_MEMBER', /already a member/],
    [409, 'ALREADY_INVITED', /already invited/],
    [409, 'BOARD_FULL', /at most 20 people/],
    [403, 'EMAIL_NOT_CONFIRMED', /First confirm your own address/],
    [400, undefined, /isn't valid/],
    [429, undefined, /Too many/],
  ])('says why an address was refused (%s %s)', async (status, code, text) => {
    refuse = () => new ApiError(status, { code });
    await open();
    invite('ines@example.com');
    const message = await screen.findByText(text);
    expect(field().getAttribute('aria-describedby')).toBe(message.id);
    expect(field().value).toBe('ines@example.com');
  });

  it('keeps the address when the network fails, and offers to retry', async () => {
    refuse = () => new TypeError('Failed to fetch');
    await open();
    invite('ines@example.com');
    expect(
      await screen.findByText('The invitation couldn’t be sent.'),
    ).toBeTruthy();
    expect(field().value).toBe('ines@example.com');
    refuse = null;
    await press('Retry');
    expect(await screen.findByText('ines@example.com')).toBeTruthy();
    await waitFor(() => expect(field().value).toBe(''));
  });

  it('asks to confirm one’s own address first', async () => {
    me.emailVerified = false;
    const dialog = await open();
    expect(dialog.textContent).toContain('camille@example.com');
    expect(screen.queryByLabelText('Email')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: /link/i }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/auth/email/confirmation', {
        method: 'POST',
      }),
    );
  });

  it('sends an expired invitation again', async () => {
    invitations = [pending('i2', 'paul@example.com', true)];
    await open();
    await press('Resend the invitation to paul@example.com');
    expect(await screen.findByText('Pending until Jan 2')).toBeTruthy();
  });

  it('cancels an invitation at once; a failure puts it back', async () => {
    invitations = [
      pending('i1', 'ines@example.com'),
      pending('i2', 'paul@example.com'),
    ];
    refuse = () => new TypeError('Failed to fetch');
    await open();
    await press('Cancel the invitation to ines@example.com');
    await waitFor(() => expect(rows('Invitations')).toHaveLength(1));
    expect(
      await screen.findByText('The invitation couldn’t be canceled.'),
    ).toBeTruthy();
    expect(rows('Invitations')[0]).toContain('ines@example.com');
    refuse = null;
    await press('Retry');
    await waitFor(() => expect(invitations).toHaveLength(1));
    await waitFor(() => expect(rows('Invitations')).toHaveLength(1));
    // The button is gone with its row.
    expect(document.activeElement).toBe(field());
  });

  it('removes a member once confirmed', async () => {
    await open();
    await press('Remove Lea Martin');
    const question = screen.getByRole('alertdialog', {
      name: 'Remove Lea Martin?',
    });
    expect(members).toHaveLength(2);
    fireEvent.click(within(question).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(rows('Members')).toHaveLength(1);
    expect(document.activeElement).toBe(field());
  });

  it('follows what others do while it is open, keeping what is typed', async () => {
    invitations = [pending('i1', 'hugo@example.com')];
    await open();
    await screen.findByText('hugo@example.com');
    fireEvent.change(field(), { target: { value: 'ines@' } });

    invitations = [];
    members = [...members!, member('u3', 'Hugo')];
    version += 1;
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await screen.findByText('Hugo Martin')).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Invitations' })).toBeNull(),
    );
    expect(field().value).toBe('ines@');
  });
});

describe('the members of someone else’s board', () => {
  beforeEach(() => {
    me.id = 'u2';
    role = 'EDITOR';
  });

  it('shows them, with nothing only the owner can do', async () => {
    const dialog = await open('Members');
    expect(rows('Members')).toEqual([
      'CMCamille Martincamille@example.comOwner',
      'LMLea Martin (you)lea@example.com',
    ]);
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Leave the board', 'Close']);
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(api).not.toHaveBeenCalledWith(
      '/boards/b1/invitations',
      expect.anything(),
    );
  });

  it('offers to leave the board', async () => {
    await open('Members');
    await press('Leave the board');
    expect(
      screen.getByRole('alertdialog', { name: 'Leave the board?' }),
    ).toBeTruthy();
    await press('Cancel');
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Leave the board' }),
      ),
    );
  });
});

describe('with an API not updated yet', () => {
  it('shows neither members nor sharing', async () => {
    role = undefined;
    members = undefined;
    renderIntl(<BoardPage id="b1" />);
    await screen.findByRole('heading', { level: 1, name: 'Website' });
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Members' })).toBeNull();
  });
});
