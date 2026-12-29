import type { Task } from '@kanbase/shared';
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
import { TasksPage } from './tasks-page';
import { TASKS_KEY } from './queries';

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  apiFetch: vi.fn(),
}));
let search = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(search),
}));
const api = vi.mocked(apiFetch);

const user = { id: 'u1', email: 'camille@example.com' };

const card = (id: string, title: string, day: string | null): Task => ({
  id,
  title,
  priority: null,
  dueDate: day && dueDateFromDay(day),
  list: {
    title: 'In progress',
    color: 'RED',
    board: { id: 'b1', title: 'Launch', color: 'RED' },
  },
});

/** Answers the user, then the tasks (an Error rejects). */
function show(tasks: Task[] | Error, prepare?: (client: QueryClient) => void) {
  api.mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve(user);
    return tasks instanceof Error
      ? Promise.reject(tasks)
      : Promise.resolve(tasks);
  });
  return renderIntl(<TasksPage />, 'en', {}, prepare);
}

const groupNames = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);

/** A folded card stays in the page, but neither Tab nor a screen reader gets to it. */
const outOfReach = (title: string) =>
  screen.getByText(title).closest('[inert]') !== null;

beforeEach(() => {
  api.mockReset();
  localStorage.clear();
  search = '';
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('TasksPage', () => {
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

  it('says when there is nothing to do', async () => {
    show([]);
    expect(
      await screen.findByRole('heading', { name: 'Nothing to do' }),
    ).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('counts the tasks with a date and without, whichever are shown', async () => {
    search = 'view=undated';
    show([
      card('c1', 'Send the quote', '2026-12-09'),
      card('c2', 'Renew the domain', '2027-06-01'),
      card('c3', 'Find a logo', null),
    ]);

    expect(await screen.findByText('Find a logo')).toBeTruthy();
    expect(screen.queryByText('Send the quote')).toBeNull();
    const tabs = within(screen.getByRole('group', { name: 'Show' }));
    expect(
      tabs.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['All3', 'With a date2', 'No date1']);
    expect(tabs.getByRole('button', { pressed: true }).textContent).toBe(
      'No date1',
    );
  });

  it('says when no task is of the kind chosen', async () => {
    search = 'view=undated';
    show([card('c1', 'Send the quote', '2026-12-09')]);
    expect(await screen.findByText('No tasks here.')).toBeTruthy();
  });

  it('folds a group, and remembers it', async () => {
    const tasks = [
      card('c1', 'Send the quote', '2026-12-07'),
      card('c2', 'Call the printer', '2026-12-09'),
    ];
    const { unmount } = show(tasks);
    const overdue = await screen.findByRole('button', { name: 'Overdue' });
    expect(overdue.getAttribute('aria-expanded')).toBe('true');
    expect(outOfReach('Send the quote')).toBe(false);

    fireEvent.click(overdue);
    expect(overdue.getAttribute('aria-expanded')).toBe('false');
    expect(outOfReach('Send the quote')).toBe(true);
    expect(outOfReach('Call the printer')).toBe(false);

    unmount();
    show(tasks);
    await screen.findByText('Call the printer');
    expect(outOfReach('Send the quote')).toBe(true);
  });

  it('says why the cards cannot be loaded', async () => {
    show(new ApiError(500, undefined));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Nothing to do')).toBeNull();
  });

  it('keeps the cards shown when a reload fails', async () => {
    const cards = [card('c1', 'Send the quote', '2026-12-09')];
    show(new ApiError(500, undefined), (client) => {
      client.setQueryData(ME_KEY, user);
      client.setQueryData(TASKS_KEY, cards);
    });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/cards/mine', expect.anything()),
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
      client.setQueryData(TASKS_KEY, cards);
    });
    await act(async () => {});
    expect(groupNames()).toEqual(['Today']);

    await act(async () => {
      vi.advanceTimersByTime(120_000);
    });
    expect(groupNames()).toEqual(['Overdue']);
  });
});
