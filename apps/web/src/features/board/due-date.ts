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
