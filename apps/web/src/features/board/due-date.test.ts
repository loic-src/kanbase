import { describe, expect, it } from 'vitest';
import { isOverdue } from './due-date';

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
