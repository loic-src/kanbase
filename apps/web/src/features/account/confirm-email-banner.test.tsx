import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ConfirmEmailBanner } from './confirm-email-banner';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/boards' }));
const api = vi.mocked(apiFetch);

const camille = {
  id: 'u1',
  email: 'camille@example.com',
  emailVerified: false as boolean | undefined,
  pendingEmail: null,
  firstName: 'Camille',
  lastName: 'Martin',
  createdAt: '2026-12-01T10:00:00.000Z',
};

/** Answers for the user, then for sending the link again. */
function answer(
  user: object,
  sendAgain = () => Promise.resolve<unknown>(null),
) {
  api.mockImplementation((path: string) =>
    path === '/auth/me' ? Promise.resolve(user) : sendAgain(),
  );
}

const NAME = { name: 'Confirm your email' };
const banner = () => screen.findByRole('region', NAME);
const sendAgain = async () => {
  await banner();
  fireEvent.click(screen.getByRole('button', { name: 'Send the link again' }));
};

beforeEach(() => {
  api.mockReset();
});

describe('ConfirmEmailBanner', () => {
  it('names the address to confirm and leads to changing it', async () => {
    answer(camille);
    renderIntl(<ConfirmEmailBanner />);

    expect((await banner()).textContent).toContain('camille@example.com');
    expect(
      screen.getByRole('link', { name: 'Change it' }).getAttribute('href'),
    ).toBe('/account');
  });

  it.each([
    ['confirmed', true],
    // The web app is deployed before the API that sends it.
    ['not given', undefined],
  ])('shows nothing when the state is %s', async (_label, emailVerified) => {
    answer({ ...camille, emailVerified });
    renderIntl(<ConfirmEmailBanner />);

    await waitFor(() => expect(api).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('region', NAME)).toBeNull();
  });

  it('sends the link again and says where', async () => {
    answer(camille);
    renderIntl(<ConfirmEmailBanner />);
    await sendAgain();

    expect(
      await screen.findByText('A link was sent to camille@example.com.'),
    ).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/auth/email/confirmation', {
      method: 'POST',
    });
  });

  it('gives the wait after too many links', async () => {
    answer(camille, () => Promise.reject(new ApiError(429, undefined, 700)));
    renderIntl(<ConfirmEmailBanner />);
    await sendAgain();

    expect(
      await screen.findByText('Too many attempts. Try again in 12 minutes.'),
    ).toBeTruthy();
  });

  it('offers to retry when the email could not leave', async () => {
    answer(camille, () => Promise.reject(new ApiError(503, undefined)));
    renderIntl(<ConfirmEmailBanner />);
    await sendAgain();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The link couldn’t be sent.',
    );
  });

  it('goes once the address is confirmed in another tab', async () => {
    answer(camille);
    renderIntl(<ConfirmEmailBanner />);
    await banner();

    answer({ ...camille, emailVerified: true });
    window.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => expect(screen.queryByRole('region', NAME)).toBeNull());
  });
});
