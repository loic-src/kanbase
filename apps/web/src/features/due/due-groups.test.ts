import type { DueCard } from '@kanbase/shared';
import { describe, expect, it } from 'vitest';
import { dueDateFromDay } from '../board/due-date';
import { groupDue } from './due-groups';

const PARIS = 'Europe/Paris';

/** A card named after its due day. */
const due = (day: string): DueCard => ({
  id: day,
  title: day,
  priority: null,
  dueDate: dueDateFromDay(day),
  list: {
    title: 'To do',
    board: { id: 'b1', title: 'Launch', color: 'TURQUOISE' },
  },
});

function groups(days: string[], now: string) {
  const { overdue, today, tomorrow, week } = groupDue(
    days.map(due),
    new Date(now),
    PARIS,
  );
  return [overdue, today, tomorrow, week].map((cards) =>
    cards.map((card) => card.title),
  );
}

describe('groupDue', () => {
  it('sorts the cards by day, up to seven days ahead', () => {
    expect(
      groups(
        [
          '2026-12-08',
          '2026-12-09',
          '2026-12-10',
          '2026-12-11',
          '2026-12-16',
          '2026-12-17',
        ],
        '2026-12-09T10:00:00Z',
      ),
    ).toEqual([
      ['2026-12-08'],
      ['2026-12-09'],
      ['2026-12-10'],
      ['2026-12-11', '2026-12-16'],
    ]);
  });

  it('counts the days in the given time zone', () => {
    // Already the 9th in Paris.
    expect(groups(['2026-12-08'], '2026-12-08T23:30:00Z')[0]).toEqual([
      '2026-12-08',
    ]);
  });
});
