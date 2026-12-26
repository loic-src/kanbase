import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { BOARDS_KEY } from '../boards/queries';
import { ConfirmEmailScreen } from './confirm-email-screen';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

beforeEach(() => {
  api.mockReset();
  window.history.replaceState(null, '', '/confirm-email#token=abc_123');
});

describe('ConfirmEmailScreen', () => {
  it('confirms as soon as it opens, and names the address', async () => {
    api.mockResolvedValue({ email: 'camille@example.com' });
    renderIntl(<ConfirmEmailScreen />);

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

  // The tiles of shared boards show the members, by address without a name.
  it('has the boards loaded again once confirmed', async () => {
    api.mockResolvedValue({ email: 'camille@example.com' });
    const { queryClient } = renderIntl(
      <ConfirmEmailScreen />,
      'en',
      {},
      (client) => client.setQueryData(BOARDS_KEY, []),
    );
    await screen.findByRole('status');
    expect(queryClient.getQueryState(BOARDS_KEY)?.isInvalidated).toBe(true);
  });

  it('says a refused link no longer works', async () => {
    api.mockRejectedValue(new ApiError(400, undefined));
    renderIntl(<ConfirmEmailScreen />);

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
    expect(api).not.toHaveBeenCalled();
  });

  it('offers to try again after a technical failure', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.mockResolvedValueOnce({ email: 'camille@example.com' });
    renderIntl(<ConfirmEmailScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect((await screen.findByRole('status')).textContent).toContain(
      'camille@example.com',
    );
  });
});
