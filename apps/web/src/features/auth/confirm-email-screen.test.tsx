import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ConfirmEmailScreen } from './confirm-email-screen';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const confirm = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Confirm my address' }));

beforeEach(() => {
  api.mockReset();
  window.history.replaceState(null, '', '/confirm-email#token=abc_123');
});

describe('ConfirmEmailScreen', () => {
  it('confirms on a click, not by being opened, and names the address', async () => {
    api.mockResolvedValue({ email: 'camille@example.com' });
    renderIntl(<ConfirmEmailScreen />);
    expect(api).not.toHaveBeenCalled();
    confirm();

    expect((await screen.findByRole('status')).textContent).toContain(
      'camille@example.com',
    );
    expect(api).toHaveBeenCalledWith('/auth/email/confirm', {
      method: 'POST',
      body: { token: 'abc_123' },
    });
    expect(
      screen.getByRole('link', { name: 'Open Kanbase' }).getAttribute('href'),
    ).toBe('/boards');
  });

  it('says a refused link no longer works', async () => {
    api.mockRejectedValue(new ApiError(400, undefined));
    renderIntl(<ConfirmEmailScreen />);
    confirm();

    expect(
      await screen.findByRole('heading', { name: 'This link no longer works' }),
    ).toBeTruthy();
  });

  it('says so at once when the address holds no token', () => {
    window.history.replaceState(null, '', '/confirm-email');
    renderIntl(<ConfirmEmailScreen />);

    expect(
      screen.getByRole('heading', { name: 'This link no longer works' }),
    ).toBeTruthy();
  });

  it('retries a technical failure from its toast', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce({ email: 'camille@example.com' });
    renderIntl(<ConfirmEmailScreen />);
    confirm();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
