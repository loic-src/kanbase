'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DayPicker } from 'react-day-picker';
import { cn } from '@/lib/utils';
import { buttonVariants } from './button';

/**
 * A month to pick a day in (react-day-picker), restyled to the design
 * system Calendar (kb-calendar): the month and the arrows on one line,
 * abbreviated weekdays in ink-muted, 32 px days, today in brand-text,
 * the chosen day on brand. Days of the months around are not shown.
 */
export function Calendar({
  className,
  classNames,
  ...props
}: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      className={cn('p-3 font-sans text-ink', className)}
      classNames={{
        months: 'relative',
        month: 'flex flex-col gap-2',
        month_caption: 'flex h-7 items-center pr-16',
        caption_label: 'text-sm/5 font-semibold first-letter:uppercase',
        nav: 'absolute top-0 right-0 flex items-center gap-1',
        button_previous: buttonVariants({
          variant: 'ghost',
          size: 'sm',
          icon: true,
        }),
        button_next: buttonVariants({
          variant: 'ghost',
          size: 'sm',
          icon: true,
        }),
        month_grid: 'border-collapse',
        weekdays: '',
        weekday:
          'h-6 w-8 p-0 text-center text-xs/4 font-semibold text-ink-muted',
        week: '',
        day: 'p-px text-center',
        day_button:
          'inline-flex size-8 cursor-pointer items-center justify-center rounded-sm text-sm/5 tabular-nums text-ink hover:bg-column focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
        today: '[&>button]:font-bold [&>button]:text-brand-text',
        selected:
          '[&>button]:bg-brand [&>button]:font-bold [&>button]:text-primary-foreground [&>button]:hover:bg-brand-hover',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft aria-hidden strokeWidth={1.75} className="size-4" />
          ) : (
            <ChevronRight aria-hidden strokeWidth={1.75} className="size-4" />
          ),
      }}
      {...props}
    />
  );
}
