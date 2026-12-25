import type { User } from '@kanbase/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { EmailForm } from './email-form';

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
const button = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });

/** Asks for a new email, the way a person does. */
function submit(email = 'new@example.com') {
  type('New email', email);
  type('Current password', ' my password ');
  fireEvent.click(button());
}

const onClose = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  api.mockReset();
});

describe('EmailForm', () => {
  it('opens on the current email, with nothing to change', () => {
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    expect(input('New email').value).toBe('camille@example.com');
    expect(button().disabled).toBe(true);
    type('New email', ' Camille@Example.com ');
    expect(button().disabled).toBe(true);
  });

  it('says where the link was sent when the change waits for it', async () => {
    const saved = { ...camille, pendingEmail: 'new@example.com' };
    api.mockResolvedValue(saved);
    const { queryClient } = renderIntl(
      <EmailForm user={camille} onClose={onClose} />,
    );
    submit();
    expect(
      await screen.findByText(
        'A link was sent to new@example.com. Your email changes once you open it.',
      ),
    ).toBeTruthy();
    expect(queryClient.getQueryData(ME_KEY)).toEqual(saved);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // An address never confirmed is replaced at once.
  it('changes the email, says so and closes', async () => {
    const saved = { ...camille, email: 'new@example.com' };
    api.mockResolvedValue(saved);
    const { queryClient } = renderIntl(
      <EmailForm user={camille} onClose={onClose} />,
    );
    submit(' New@example.com ');
    expect(await screen.findByText('Your email is changed.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/auth/email', {
      method: 'PATCH',
      body: { email: 'New@example.com', currentPassword: ' my password ' },
    });
    expect(queryClient.getQueryData(ME_KEY)).toEqual(saved);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says the password is wrong under its field, the email kept', async () => {
    api.mockRejectedValue(new ApiError(403, 'raw'));
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await screen.findByText('This is not your current password.');
    expect(document.activeElement).toBe(input('Current password'));
    expect(input('New email').value).toBe('new@example.com');
  });

  it('says the email is taken under its field, without a way to sign in', async () => {
    api.mockRejectedValue(new ApiError(409, 'raw'));
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await screen.findByText('An account already exists with this email.');
    expect(document.activeElement).toBe(input('New email'));
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('says the email is not valid when only the API sees it', async () => {
    api.mockRejectedValue(new ApiError(400, 'raw'));
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await screen.findByText("This email isn't valid.");
    expect(document.activeElement).toBe(input('New email'));
  });

  it('waits after too many wrong passwords', async () => {
    api.mockRejectedValue(new ApiError(429, 'raw', 720));
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await screen.findByText('Too many attempts. Try again in 12 minutes.');
    expect(button().disabled).toBe(true);
  });

  it('reports a network failure in a toast, with Retry, the input kept', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValue({ ...camille, email: 'new@example.com' });
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await screen.findByText('Your email couldn’t be changed.');
    expect(input('Current password').value).toBe(' my password ');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('cannot be edited while it is being sent', async () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<EmailForm user={camille} onClose={onClose} />);
    submit();
    await waitFor(() => expect(input('New email').readOnly).toBe(true));
    expect(input('Current password').readOnly).toBe(true);
  });
});
