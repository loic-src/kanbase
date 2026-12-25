import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ForgotPasswordScreen } from './password-reset-screens';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

function send(email: string, button = 'Send the link') {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole('button', { name: button }));
}

beforeEach(() => {
  api.mockReset();
});

describe('ForgotPasswordScreen', () => {
  it('asks for a link in the language shown, without saying whether the account exists', async () => {
    api.mockResolvedValue(undefined);
    renderIntl(<ForgotPasswordScreen />, 'fr');
    send(' camille@example.com ', 'Envoyer le lien');

    expect((await screen.findByRole('status')).textContent).toBe(
      'Si un compte existe, un lien vous y attend.',
    );
    expect(screen.getByText('camille@example.com')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'camille@example.com', locale: 'fr' },
    });
  });

  it('goes back to the form to correct the address', async () => {
    api.mockResolvedValue(undefined);
    renderIntl(<ForgotPasswordScreen />);
    send('camile@example.com');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));

    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe(
      'camile@example.com',
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sends nothing without a valid email', () => {
    renderIntl(<ForgotPasswordScreen />);
    send('camille');

    expect(screen.getByText("This email isn't valid.")).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('gives the wait on a 429', async () => {
    api.mockRejectedValue(new ApiError(429, undefined, 700));
    renderIntl(<ForgotPasswordScreen />);
    send('camille@example.com');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Too many attempts. Try again in 12 minutes.',
    );
  });

  it('retries a technical failure from its toast', async () => {
    api.mockRejectedValueOnce(new ApiError(503, undefined));
    api.mockResolvedValueOnce(undefined);
    renderIntl(<ForgotPasswordScreen />);
    send('camille@example.com');
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The link couldn’t be sent.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
