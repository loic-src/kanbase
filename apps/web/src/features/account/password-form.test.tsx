import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { PasswordForm } from './password-form';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) =>
  fireEvent.change(input(label), { target: { value } });
const button = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Change password' });

function submit(current = ' old password ', next = ' new password ') {
  type('Current password', current);
  type('New password', next);
  fireEvent.click(button());
}

beforeEach(() => {
  api.mockReset();
  renderIntl(<PasswordForm email="camille@example.com" />);
});

describe('PasswordForm', () => {
  it('changes the password, sent as typed, and forgets both', async () => {
    api.mockResolvedValue(undefined);
    submit();
    expect(await screen.findByText('Your password is changed.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/auth/password', {
      method: 'PATCH',
      body: {
        currentPassword: ' old password ',
        newPassword: ' new password ',
      },
    });
    expect(input('Current password').value).toBe('');
    expect(input('New password').value).toBe('');
    // Leaving the emptied field is not a mistake.
    fireEvent.blur(input('New password'));
    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('asks nothing of someone who only goes through the fields', () => {
    fireEvent.blur(input('Current password'));
    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('refuses a new password that is too short, sending nothing', () => {
    submit('old password', '1234567');
    expect(
      screen.getByText('8 characters minimum: 1 more needed.'),
    ).toBeTruthy();
    expect(document.activeElement).toBe(input('New password'));
    expect(api).not.toHaveBeenCalled();
  });

  it('asks for the current password, sending nothing', () => {
    submit('');
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(document.activeElement).toBe(input('Current password'));
    expect(api).not.toHaveBeenCalled();
  });

  it('says the current password is wrong, the new one kept', async () => {
    api.mockRejectedValue(new ApiError(403, 'raw'));
    submit();
    await screen.findByText('This is not your current password.');
    expect(document.activeElement).toBe(input('Current password'));
    expect(input('New password').value).toBe(' new password ');
  });

  it('waits after too many wrong passwords', async () => {
    api.mockRejectedValue(new ApiError(429, 'raw', 720));
    submit();
    await screen.findByText('Too many attempts. Try again in 12 minutes.');
    expect(button().disabled).toBe(true);
  });

  it('reports a network failure in a toast, with Retry', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue(undefined);
    submit();
    await screen.findByText('Your password couldn’t be changed.');
    expect(input('New password').value).toBe(' new password ');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Your password is changed.');
  });

  it('takes Retry away once a password is edited: it would send the old one', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue(undefined);
    submit('old password', 'first-choice');
    await screen.findByText('Your password couldn’t be changed.');
    type('New password', 'second-choice');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull(),
    );
    fireEvent.click(button());
    await screen.findByText('Your password is changed.');
    expect(api).toHaveBeenLastCalledWith('/auth/password', {
      method: 'PATCH',
      body: { currentPassword: 'old password', newPassword: 'second-choice' },
    });
  });

  it('cannot be edited while it is being sent', async () => {
    api.mockReturnValue(new Promise(() => {}));
    submit();
    await waitFor(() => expect(input('New password').readOnly).toBe(true));
    expect(input('Current password').readOnly).toBe(true);
  });
});
