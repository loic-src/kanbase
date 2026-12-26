import type { User } from '@kanbase/shared';
import type { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { BOARDS_KEY } from '../boards/queries';
import { ProfileForm } from './profile-form';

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

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) =>
  fireEvent.change(input(label), { target: { value } });
const save = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
const me = (queryClient: QueryClient) => queryClient.getQueryData(ME_KEY);

const onClose = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  api.mockReset();
});

describe('ProfileForm', () => {
  it('opens on the current names, with nothing to save', () => {
    renderIntl(<ProfileForm user={camille} onClose={onClose} />);
    expect(input('First name').value).toBe('Camille');
    expect(input('Last name').value).toBe('Martin');
    expect(save().disabled).toBe(true);
    type('First name', ' Camille ');
    expect(save().disabled).toBe(true);
  });

  it('saves the trimmed names, says so, and shows them everywhere', async () => {
    const saved = { ...camille, lastName: 'Durand' };
    api.mockResolvedValue(saved);
    const { queryClient } = renderIntl(
      <ProfileForm user={camille} onClose={onClose} />,
    );
    type('Last name', ' Durand ');
    fireEvent.click(save());
    expect(await screen.findByText('Your name is saved.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/auth/me', {
      method: 'PATCH',
      body: { firstName: 'Camille', lastName: 'Durand' },
    });
    expect(me(queryClient)).toEqual(saved);
  });

  // The tiles of shared boards show the members' names.
  it('has the boards loaded again once the name is saved', async () => {
    api.mockResolvedValue({ ...camille, lastName: 'Durand' });
    const { queryClient } = renderIntl(
      <ProfileForm user={camille} onClose={onClose} />,
      'en',
      {},
      (client) => client.setQueryData(BOARDS_KEY, []),
    );
    type('Last name', 'Durand');
    fireEvent.click(save());
    await screen.findByText('Your name is saved.');
    expect(queryClient.getQueryState(BOARDS_KEY)?.isInvalidated).toBe(true);
  });

  it('asks for a missing name, sending nothing', () => {
    renderIntl(<ProfileForm user={camille} onClose={onClose} />);
    type('First name', ' ');
    fireEvent.click(save());
    expect(screen.getByText('Enter your first name.')).toBeTruthy();
    expect(document.activeElement).toBe(input('First name'));
    expect(api).not.toHaveBeenCalled();
  });

  it('lets an account without names add them', async () => {
    api.mockResolvedValue(camille);
    renderIntl(
      <ProfileForm
        user={{ ...camille, firstName: '', lastName: '' }}
        onClose={onClose}
      />,
    );
    type('First name', 'Camille');
    type('Last name', 'Martin');
    fireEvent.click(save());
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  });

  it('keeps what is being typed when the user is loaded again', () => {
    const { rerender } = renderIntl(
      <ProfileForm user={camille} onClose={onClose} />,
    );
    type('Last name', 'Dur');
    rerender(<ProfileForm user={{ ...camille }} onClose={onClose} />);
    expect(input('Last name').value).toBe('Dur');
  });

  it('reports a network failure in a toast, with Retry, the names kept', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue({ ...camille, lastName: 'Durand' });
    renderIntl(<ProfileForm user={camille} onClose={onClose} />);
    type('Last name', 'Durand');
    fireEvent.click(save());
    await screen.findByText('Your name couldn’t be saved.');
    expect(input('Last name').value).toBe('Durand');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Your name is saved.');
    expect(api.mock.calls[1]).toEqual(api.mock.calls[0]);
  });

  it('takes its toast away once the page is left', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    const { rerender } = renderIntl(
      <ProfileForm user={camille} onClose={onClose} />,
    );
    type('Last name', 'Durand');
    fireEvent.click(save());
    await screen.findByRole('alert');
    rerender(<p>Elsewhere</p>);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
