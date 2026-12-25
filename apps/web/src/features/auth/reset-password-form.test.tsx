import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ResetPasswordScreen } from './password-reset-screens';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const open = (hash: string) =>
  window.history.replaceState(null, '', `/reset-password${hash}`);

function send(password: string) {
  fireEvent.change(screen.getByLabelText('New password'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save the password' }));
}

beforeEach(() => {
  api.mockReset();
  open('#token=abc_123');
});

describe('ResetPasswordScreen', () => {
  it('sends the token of the address with the new password, then leads to signing in', async () => {
    api.mockResolvedValue(undefined);
    renderIntl(<ResetPasswordScreen />);
    send('battery-staple');

    const signIn = await screen.findByRole('link', { name: 'Sign in' });
    expect(signIn.getAttribute('href')).toBe('/login');
    expect(api).toHaveBeenCalledWith('/auth/reset-password', {
      method: 'POST',
      body: { token: 'abc_123', password: 'battery-staple' },
    });
  });

  it('sends nothing when the password is too short', () => {
    renderIntl(<ResetPasswordScreen />);
    send('short');

    expect(
      screen.getByText('8 characters minimum: 3 more needed.'),
    ).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('offers a new link when this one is refused', async () => {
    api.mockRejectedValue(new ApiError(400, undefined));
    renderIntl(<ResetPasswordScreen />);
    send('battery-staple');

    const again = await screen.findByRole('link', {
      name: 'Ask for a new link',
    });
    expect(again.getAttribute('href')).toBe('/forgot-password');
    expect(screen.queryByLabelText('New password')).toBeNull();
  });

  it('offers a new link at once when the address holds none', () => {
    open('');
    renderIntl(<ResetPasswordScreen />);

    expect(
      screen.getByRole('link', { name: 'Ask for a new link' }),
    ).toBeTruthy();
  });

  it('starts over when another link is opened in the same tab', async () => {
    api.mockRejectedValue(new ApiError(400, undefined));
    renderIntl(<ResetPasswordScreen />);
    send('battery-staple');
    await screen.findByRole('link', { name: 'Ask for a new link' });

    open('#token=newer');
    act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')));

    expect(screen.getByLabelText('New password')).toBeTruthy();
  });

  it('keeps the password typed on a technical failure', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    renderIntl(<ResetPasswordScreen />);
    send('battery-staple');

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Your password couldn’t be changed.',
    );
    expect(
      (screen.getByLabelText('New password') as HTMLInputElement).value,
    ).toBe('battery-staple');
  });
});
