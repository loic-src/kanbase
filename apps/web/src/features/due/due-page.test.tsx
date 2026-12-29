import type { DueCard } from '@kanbase/shared';
import type { QueryClient } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../lib/api';
import { renderIntl } from '../../test/intl';
import { ME_KEY } from '../auth/session';
import { dueDateFromDay } from '../board/due-date';
import { boardKey } from '../boards/queries';
import { DuePage } from './due-page';
import { DUE_KEY } from './queries';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
const api = vi.mocked(apiFetch);

const user = { id: 'u1', email: 'camille@example.com' };

const card = (id: string, title: string, day: string): DueCard => ({
  id,
  title,
  priority: null,
  dueDate: dueDateFromDay(day),
  list: {
    title: 'In progress',
    board: { id: 'b1', title: 'Launch', color: 'RED' },
  },
});

/** Answers the user, then the cards due (an Error rejects). */
function show(due: DueCard[] | Error, prepare?: (client: QueryClient) => void) {
  api.mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve(user);
    return due instanceof Error ? Promise.reject(due) : Promise.resolve(due);
  });
  return renderIntl(<DuePage />, 'en', {}, prepare);
}

const groupNames = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);

beforeEach(() => {
  api.mockReset();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('DuePage', () => {
  it('groups the cards by day, without the empty groups', async () => {
    show([
      card('c1', 'Send the quote', '2026-12-07'),
      card('c2', 'Call the printer', '2026-12-09'),
    ]);

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(groupNames()).toEqual(['Overdue', 'Today']);
    expect(within(today).getByText('Call the printer')).toBeTruthy();
    expect(within(today).queryByText('Send the quote')).toBeNull();
  });

  it('links each card to its place, naming its board and list', async () => {
    show([card('c1', 'Send the quote', '2026-12-09')]);

    const link = await screen.findByRole('link', { name: 'Send the quote' });
    expect(link.getAttribute('href')).toBe('/boards/b1?card=c1');
    const row = screen.getByRole('listitem').textContent;
    expect(row).toContain('Launch');
    expect(row).toContain('In progress');
  });

  it('has the board load again as a card opens: its copy may lack a new card', async () => {
    let client!: QueryClient;
    show([card('c1', 'Send the quote', '2026-12-09')], (queryClient) => {
      client = queryClient;
      client.setQueryData(boardKey('b1'), { id: 'b1', lists: [] });
    });
    const link = await screen.findByRole('link', { name: 'Send the quote' });
    expect(client.getQueryState(boardKey('b1'))?.isInvalidated).toBe(false);

    fireEvent.click(link);
    expect(client.getQueryState(boardKey('b1'))?.isInvalidated).toBe(true);
  });

  it('says when nothing is due in the next seven days', async () => {
    // The API looks a little further ahead.
    show([card('c1', 'Later', '2026-12-17')]);
    expect(
      await screen.findByRole('heading', { name: 'Nothing due soon' }),
    ).toBeTruthy();
    expect(screen.queryByText('Later')).toBeNull();
  });

  it('says why the cards cannot be loaded', async () => {
    show(new ApiError(500, undefined));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Nothing due soon')).toBeNull();
  });

  it('keeps the cards shown when a reload fails', async () => {
    const cards = [card('c1', 'Send the quote', '2026-12-09')];
    show(new ApiError(500, undefined), (client) => {
      client.setQueryData(ME_KEY, user);
      client.setQueryData(DUE_KEY, cards);
    });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/due', expect.anything()),
    );
    await act(async () => {});

    expect(screen.getByText('Send the quote')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('moves a card to Overdue at midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-09T22:59:00Z')); // 23:59 in Paris
    const cards = [card('c1', 'Send the quote', '2026-12-09')];
    show(cards, (client) => {
      client.setQueryData(ME_KEY, user);
      client.setQueryData(DUE_KEY, cards);
    });
    await act(async () => {});
    expect(groupNames()).toEqual(['Today']);

    await act(async () => {
      vi.advanceTimersByTime(120_000);
    });
    expect(groupNames()).toEqual(['Overdue']);
  });
});
