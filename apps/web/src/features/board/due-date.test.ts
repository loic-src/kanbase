import { describe, expect, it } from 'vitest';
import { dueDateFromDay, dueDayOf, dueSoon, isOverdue } from './due-date';

const PARIS = 'Europe/Paris';

describe('isOverdue', () => {
  it('is overdue from the day after the due date', () => {
    expect(
      isOverdue(
        '2026-12-08T10:00:00Z',
        new Date('2026-12-09T08:00:00Z'),
        PARIS,
      ),
    ).toBe(true);
  });

  it('is not overdue on the due day itself', () => {
    expect(
      isOverdue(
        '2026-12-09T05:00:00Z',
        new Date('2026-12-09T21:00:00Z'),
        PARIS,
      ),
    ).toBe(false);
  });

  it('counts days in the given time zone', () => {
    // 23:30 UTC on the 8th is 00:30 on the 9th in Paris.
    expect(
      isOverdue(
        '2026-12-08T12:00:00Z',
        new Date('2026-12-08T23:30:00Z'),
        PARIS,
      ),
    ).toBe(true);
  });

  it('is not overdue before the due date', () => {
    expect(
      isOverdue(
        '2026-12-12T10:00:00Z',
        new Date('2026-12-09T08:00:00Z'),
        PARIS,
      ),
    ).toBe(false);
  });
});

describe('dueSoon', () => {
  it.each([
    ['2026-12-08', null],
    ['2026-12-09', 'today'],
    ['2026-12-10', 'tomorrow'],
    ['2026-12-11', null],
  ])('on December 9, a card due on %s: %s', (day, soon) => {
    const now = new Date('2026-12-09T10:00:00Z');
    expect(dueSoon(dueDateFromDay(day), now, PARIS)).toBe(soon);
  });

  it('counts days in the given time zone, across a new year', () => {
    // 23:30 UTC on the 30th is 00:30 on the 31st in Paris.
    const now = new Date('2026-12-30T23:30:00Z');
    expect(dueSoon(dueDateFromDay('2026-12-31'), now, PARIS)).toBe('today');
    expect(dueSoon(dueDateFromDay('2027-01-01'), now, PARIS)).toBe('tomorrow');
  });

  it('finds tomorrow on the night the clocks go back', () => {
    // A 25-hour day in Paris: 24 hours later is still the 25th.
    const now = new Date('2026-10-24T22:30:00Z');
    expect(dueSoon(dueDateFromDay('2026-10-26'), now, PARIS)).toBe('tomorrow');
  });
});

describe('dueDateFromDay', () => {
  it('stores the day at noon UTC', () => {
    expect(dueDateFromDay('2026-12-18')).toBe('2026-12-18T12:00:00.000Z');
  });
});

describe('dueDayOf', () => {
  it.each(['Europe/Paris', 'UTC', 'Pacific/Honolulu', 'Pacific/Noumea'])(
    'reads the same day back in %s',
    (timeZone) => {
      expect(dueDayOf(dueDateFromDay('2026-12-18'), timeZone)).toBe(
        '2026-12-18',
      );
    },
  );
});
