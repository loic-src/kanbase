import { describe, expect, it } from 'vitest';
import { boardInitials } from './board-initials';

describe('boardInitials', () => {
  it.each([
    ['Minutes of meetings', 'MM'],
    ['Accounts 2026', 'AC'],
    ['Photo studio website', 'PS'],
    ['Launch of the newsletter', 'LT'],
    ['Q1 prospecting', 'QP'],
    ['été à Lyon', 'ÉL'],
    ['🎉 Party', 'PA'],
    ['Q1', 'Q1'],
    ['2026', '20'],
    ['x', 'X'],
    ['  Booking  of  rooms ', 'BR'],
  ])('%s → %s', (title, expected) => {
    expect(boardInitials(title)).toBe(expected);
  });
});
