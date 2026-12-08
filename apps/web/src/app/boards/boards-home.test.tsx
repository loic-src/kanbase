import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { BoardsHome } from './boards-home';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

beforeEach(() => {
  api.mockReset();
});

describe('BoardsHome', () => {
  it('shows nothing until the user is known', () => {
    api.mockReturnValue(new Promise(() => {}));
    renderIntl(<BoardsHome />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('greets the user, with a way out', async () => {
    api.mockResolvedValue({ firstName: 'Camille' });
    renderIntl(<BoardsHome />);
    expect(
      await screen.findByRole('heading', { name: 'Bonjour, Camille' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeTruthy();
  });

  it('shows nothing on a 401, while going to sign in', async () => {
    api.mockRejectedValue(new ApiError(401, undefined));
    renderIntl(<BoardsHome />);
    await Promise.resolve();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('explains a failure other than a lost session', async () => {
    api.mockRejectedValue(new TypeError('Failed to fetch'));
    renderIntl(<BoardsHome />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de joindre Kanbase',
    );
  });
});
