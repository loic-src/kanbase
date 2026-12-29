import type { Task } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import { dueDateFromDay } from '../board/due-date';
import { groupTasks } from './task-groups';

const PARIS = 'Europe/Paris';

/** A task named after its due day. */
const task = (day: string | null): Task => ({
  id: day ?? 'none',
  title: day ?? 'none',
  priority: null,
  dueDate: day && dueDateFromDay(day),
  list: {
    title: 'To do',
    color: 'TURQUOISE',
    board: { id: 'b1', title: 'Launch', color: 'TURQUOISE' },
  },
});

function groups(days: (string | null)[], now: string) {
  const { overdue, today, tomorrow, week, later, undated } = groupTasks(
    days.map(task),
    new Date(now),
    PARIS,
  );
  return [overdue, today, tomorrow, week, later, undated].map((tasks) =>
    tasks.map(({ title }) => title),
  );
}

describe('groupTasks', () => {
  it('sorts the tasks by day, those without a date apart', () => {
    expect(
      groups(
        [
          '2026-12-08',
          '2026-12-09',
          '2026-12-10',
          '2026-12-11',
          '2026-12-16',
          '2026-12-17',
          '2027-06-01',
          null,
        ],
        '2026-12-09T10:00:00Z',
      ),
    ).toEqual([
      ['2026-12-08'],
      ['2026-12-09'],
      ['2026-12-10'],
      ['2026-12-11', '2026-12-16'],
      ['2026-12-17', '2027-06-01'],
      ['none'],
    ]);
  });

  it('counts the days in the given time zone', () => {
    // Already the 9th in Paris.
    expect(groups(['2026-12-08'], '2026-12-08T23:30:00Z')[0]).toEqual([
      '2026-12-08',
    ]);
  });
});
