'use client';

import { CalendarDays, Clock } from 'lucide-react';
import { useFormatter, useNow, useTimeZone, useTranslations } from 'next-intl';
import { cn } from '../../lib/utils';
import { dueSoon, isOverdue } from './due-date';

/** Closer than this to today, a date needs no year. */
const HALF_A_YEAR = 183 * 24 * 60 * 60 * 1000;

/**
 * A card's due date: "Today" or "Tomorrow" when it is that close, in red with
 * a clock once passed. `finished`: always a plain date, nothing is late.
 */
export function DueLabel({
  dueDate,
  finished = false,
}: {
  dueDate: string;
  finished?: boolean;
}) {
  const t = useTranslations('Board');
  const format = useFormatter();
  // Every minute: a date turns overdue at midnight on a page left open.
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';

  const date = new Date(dueDate);
  const year = (d: Date) => format.dateTime(d, { year: 'numeric' });
  const near =
    year(date) === year(now) ||
    Math.abs(date.getTime() - now.getTime()) < HALF_A_YEAR;
  const text = format.dateTime(date, {
    day: 'numeric',
    month: 'short',
    ...(near ? {} : { year: 'numeric' }),
  });
  const soon = finished ? null : dueSoon(dueDate, now, timeZone);
  const overdue = !finished && isOverdue(dueDate, now, timeZone);
  const Icon = overdue ? Clock : CalendarDays;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1',
        overdue && 'text-danger',
        soon && 'text-due-soon',
      )}
    >
      <Icon aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0" />
      <span className="sr-only">{t(overdue ? 'overdue' : 'due')} </span>
      <span>{soon ? t(soon) : text}</span>
    </span>
  );
}
