import type { DueCard } from '@kanbase/shared';
import { daysUntil } from '../board/due-date';

/** The groups of "Due soon", in their order. */
export const DUE_GROUPS = ['overdue', 'today', 'tomorrow', 'week'] as const;
export type DueGroup = (typeof DUE_GROUPS)[number];

/**
 * The cards by the day they are due, in the order given. `week` ends seven
 * days from today; the API looks a little further, those are left out.
 */
export function groupDue(
  cards: DueCard[],
  now: Date,
  timeZone: string,
): Record<DueGroup, DueCard[]> {
  const groups: Record<DueGroup, DueCard[]> = {
    overdue: [],
    today: [],
    tomorrow: [],
    week: [],
  };
  for (const card of cards) {
    const days = daysUntil(card.dueDate, now, timeZone);
    if (days < 0) groups.overdue.push(card);
    else if (days === 0) groups.today.push(card);
    else if (days === 1) groups.tomorrow.push(card);
    else if (days <= 7) groups.week.push(card);
  }
  return groups;
}
