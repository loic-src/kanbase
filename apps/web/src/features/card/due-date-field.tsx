'use client';

import type { Card } from '@kanbase/shared';
import { CalendarDays, X } from 'lucide-react';
import {
  useFormatter,
  useLocale,
  useNow,
  useTimeZone,
  useTranslations,
} from 'next-intl';
import { useId, useState } from 'react';
import { enUS, fr } from 'react-day-picker/locale';
import { Button } from '../../components/ui/button';
import { Calendar } from '../../components/ui/calendar';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { dueDateFromDay, dueDayOf } from '../board/due-date';
import { useUpdateCard } from '../board/queries';

/** A YYYY-MM-DD day as the calendar's local date (midnight, this device). */
function localDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year!, month! - 1, date);
}

/** A local date picked in the calendar, as YYYY-MM-DD. */
function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The card's due date (design system Calendar): a field that opens the
 * calendar under it, on the due date's month (or this month). Picking a
 * day saves it (noon UTC) and closes; Clear takes it away. The month and
 * the year can be picked in the caption. Days are read
 * in TIME_ZONE, as on the board.
 */
export function DueDateField({
  boardId,
  card,
}: {
  boardId: string;
  card: Card;
}) {
  const t = useTranslations('Card');
  const format = useFormatter();
  const locale = useLocale();
  const timeZone = useTimeZone() ?? 'UTC';
  const now = useNow();
  const update = useUpdateCard(boardId);
  const { fail, clear } = useFailureToast();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const labelId = useId();
  const valueId = useId();
  const due =
    card.dueDate === null
      ? undefined
      : localDate(dueDayOf(card.dueDate, timeZone));
  const today = localDate(dueDayOf(now, timeZone));
  // Years in the caption: last year to ten years ahead, the due date's too.
  const dueYear = due?.getFullYear() ?? today.getFullYear();
  const firstYear = Math.min(today.getFullYear() - 1, dueYear);
  const lastYear = Math.max(today.getFullYear(), dueYear) + 10;

  const save = (dueDate: string | null) => {
    setSending(true);
    update
      .mutateAsync({ id: card.id, dueDate })
      .then(
        () => clear('cardDueDate'),
        (reason: unknown) => {
          if (isTechnicalError(reason))
            fail('cardDueDate', () => save(dueDate));
        },
      )
      .finally(() => setSending(false));
  };

  return (
    <div>
      <span
        id={labelId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {t('dueDate')}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="flex h-9 items-center gap-2 rounded-md border border-line-strong bg-card px-2.5 text-ink-muted focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand has-[button:first-of-type:hover]:bg-column">
            <CalendarDays
              aria-hidden
              strokeWidth={1.75}
              className="size-4 shrink-0"
            />
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={sending}
                aria-labelledby={`${labelId} ${valueId}`}
                className="h-full min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm/5 tabular-nums text-ink outline-hidden disabled:cursor-default"
              >
                <span
                  id={valueId}
                  className={due ? undefined : 'text-ink-muted'}
                >
                  {card.dueDate === null
                    ? t('noDueDate')
                    : format.dateTime(new Date(card.dueDate), {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                </span>
              </button>
            </PopoverTrigger>
            {card.dueDate !== null && (
              <Button
                variant="ghost"
                size="sm"
                icon
                className="-mr-1.5"
                disabled={sending}
                aria-label={t('clearDueDate')}
                onClick={() => save(null)}
              >
                <X aria-hidden strokeWidth={1.75} />
              </Button>
            )}
          </div>
        </PopoverAnchor>
        <PopoverContent
          aria-label={t('pickDueDate')}
          // The focus goes to the chosen day, else today.
          onOpenAutoFocus={(event) => {
            const content = event.currentTarget as HTMLElement;
            const day =
              content.querySelector<HTMLElement>(
                '[aria-selected="true"] button',
              ) ?? content.querySelector<HTMLElement>('[data-today] button');
            if (day) {
              event.preventDefault();
              day.focus();
            }
          }}
        >
          <Calendar
            mode="single"
            required
            locale={locale === 'fr' ? fr : enUS}
            weekStartsOn={locale === 'fr' ? 1 : 0}
            today={today}
            captionLayout="dropdown"
            startMonth={new Date(firstYear, 0)}
            endMonth={new Date(lastYear, 11)}
            defaultMonth={due}
            selected={due}
            onSelect={(date) => {
              setOpen(false);
              const day = dayOf(date);
              if (due && dayOf(due) === day) return;
              save(dueDateFromDay(day));
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
