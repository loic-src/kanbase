/** The calendar day of a due date in a time zone, as YYYY-MM-DD. */
export function dueDayOf(dueDate: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(dueDate));
}

/**
 * The due date stored for a day (YYYY-MM-DD): noon UTC, which falls on the
 * same day from UTC-11 to UTC+11.
 */
export function dueDateFromDay(day: string): string {
  return `${day}T12:00:00.000Z`;
}

/** Whether the due day is already past: a card due today is not overdue. */
export function isOverdue(
  dueDate: string,
  now: Date,
  timeZone: string,
): boolean {
  return dueDayOf(dueDate, timeZone) < dueDayOf(now, timeZone);
}

/** Whether a card is due today or tomorrow, the two days named as such. */
export function dueSoon(
  dueDate: string,
  now: Date,
  timeZone: string,
): 'today' | 'tomorrow' | null {
  const due = dueDayOf(dueDate, timeZone);
  const today = dueDayOf(now, timeZone);
  if (due === today) return 'today';
  // The day after on the calendar, not 24 hours later (the clocks change).
  const next = new Date(dueDateFromDay(today));
  next.setUTCDate(next.getUTCDate() + 1);
  return due === dueDayOf(next, 'UTC') ? 'tomorrow' : null;
}
