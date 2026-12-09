/** The calendar day of an instant in a time zone, as YYYY-MM-DD. */
function day(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Whether the due day is already past: a card due today is not overdue. */
export function isOverdue(
  dueDate: string,
  now: Date,
  timeZone: string,
): boolean {
  return day(new Date(dueDate), timeZone) < day(now, timeZone);
}
