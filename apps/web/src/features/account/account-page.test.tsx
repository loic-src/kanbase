import type { User } from '@kanbase/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { AccountPage } from './account-page';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const camille: User = {
  id: 'u1',
  email: 'camille@example.com',
  emailVerified: true,
  pendingEmail: null,
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const row = (name: string) => within(screen.getByRole('region', { name }));
const edit = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name: `Edit ${name}` });
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

function open(user = camille) {
  renderIntl(<AccountPage />, 'en', { staleTime: Infinity }, (queryClient) =>
    queryClient.setQueryData(ME_KEY, user),
  );
}

beforeEach(() => {
  api.mockReset();
});

describe('AccountPage', () => {
  it('shows the account, without any field', () => {
    open();
    expect(row('Name').getByText('Camille Martin')).toBeTruthy();
    expect(row('Email').getByText('camille@example.com')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('says when an account has no name yet', () => {
    open({ ...camille, firstName: '', lastName: '' });
    expect(row('Name').getByText('Not set')).toBeTruthy();
  });

  describe('with a new email to confirm', () => {
    const waiting = { ...camille, pendingEmail: 'new@example.com' };
    const press = (name: string) =>
      fireEvent.click(row('Email').getByRole('button', { name }));

    /** Answers for the account as it is now, then for the request. */
    const answer = (
      user: User,
      request = () => Promise.resolve<unknown>(null),
    ) =>
      api.mockImplementation((path) =>
        path === '/auth/me' ? Promise.resolve(user) : request(),
      );

    it('shows it under the current one, and sends its link again', async () => {
      answer(waiting);
      open(waiting);
      expect(row('Email').getByText('camille@example.com')).toBeTruthy();
      expect(row('Email').getByText('new@example.com')).toBeTruthy();

      press('Send the link again');

      expect(
        await screen.findByText('A link was sent to new@example.com.'),
      ).toBeTruthy();
      expect(api).toHaveBeenCalledWith('/auth/email/confirmation', {
        method: 'POST',
      });
    });

    it('says no link was sent once the change has expired', async () => {
      answer(camille);
      open(waiting);

      press('Send the link again');

      await screen.findByText(
        'new@example.com is no longer waiting to be confirmed: no link was sent.',
      );
      expect(row('Email').queryByText('new@example.com')).toBeNull();
    });

    it('names the address the link went to when it changed elsewhere', async () => {
      answer({ ...camille, pendingEmail: 'other@example.com' });
      open(waiting);

      press('Send the link again');

      await screen.findByText('A link was sent to other@example.com.');
    });

    it('says the change is canceled when another account took the email', async () => {
      answer(camille, () => Promise.reject(new ApiError(409, 'raw')));
      open(waiting);

      press('Send the link again');

      await screen.findByText(
        'An account already exists with new@example.com: the change is canceled.',
      );
      expect(row('Email').queryByText('new@example.com')).toBeNull();
    });

    it('cancels the change', async () => {
      answer(camille);
      open(waiting);

      press('Cancel the change');

      await waitFor(() =>
        expect(row('Email').queryByText('new@example.com')).toBeNull(),
      );
      expect(api).toHaveBeenCalledWith('/auth/email/confirmation', {
        method: 'DELETE',
      });
      await waitFor(() => expect(document.activeElement).toBe(edit('email')));
    });

    it('keeps it and offers to retry when canceling fails', async () => {
      api.mockRejectedValue(new ApiError(503, undefined));
      open(waiting);

      press('Cancel the change');

      await screen.findByText('The change of email couldn’t be canceled.');
      expect(row('Email').getByText('new@example.com')).toBeTruthy();
    });
  });

  it('opens one row at a time, ready to type', () => {
    open();
    fireEvent.click(edit('name'));
    expect(document.activeElement).toBe(field('First name'));
    fireEvent.click(edit('email'));
    expect(document.activeElement).toBe(field('New email'));
    expect(screen.queryByLabelText('First name')).toBeNull();
  });

  it.each([
    [
      'Cancel',
      () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    ['Escape', () => fireEvent.keyDown(field('Last name'), { key: 'Escape' })],
  ])(
    '%s closes the row, forgets the input, gives the focus back',
    (_, leave) => {
      open();
      fireEvent.click(edit('name'));
      fireEvent.change(field('Last name'), { target: { value: 'Durand' } });
      leave();
      expect(document.activeElement).toBe(edit('name'));
      fireEvent.click(edit('name'));
      expect(field('Last name').value).toBe('Martin');
    },
  );

  it('closes the row once saved, showing the new value', async () => {
    api.mockResolvedValue({ ...camille, lastName: 'Durand' });
    open();
    fireEvent.click(edit('name'));
    fireEvent.change(field('Last name'), { target: { value: 'Durand' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await row('Name').findByText('Camille Durand');
    expect(document.activeElement).toBe(edit('name'));
  });

  it('keeps the row open while it is being saved', async () => {
    api.mockReturnValue(new Promise(() => {}));
    open();
    fireEvent.click(edit('name'));
    fireEvent.change(field('Last name'), { target: { value: 'Durand' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(edit('email').disabled).toBe(true));
    fireEvent.keyDown(field('Last name'), { key: 'Escape' });
    expect(field('Last name').value).toBe('Durand');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' })
        .disabled,
    ).toBe(true);
  });
});
