'use client';

import { richTextPlainText, type Priority } from '@kanbase/shared';
import { AlignLeft, CalendarDays, Clock, SquareCheck } from 'lucide-react';
import { useFormatter, useNow, useTimeZone, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { MouseEvent } from 'react';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';
import type { BoardCard } from './card-filter';
import { isOverdue } from './due-date';

const TONES = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
} as const satisfies Record<Priority, string>;

const icon = 'size-3.5 shrink-0';

/**
 * A card in its list (design system kb-card): its title, then the details
 * it has (no line without any): priority (optional), due date, checklist
 * progress and a sign of a description. Its title is a link to the card's
 * address that covers the whole card: a click opens the modal in place
 * (`onOpen`), a middle click or Ctrl+click a new tab.
 */
export function BoardCardItem({
  card,
  href,
  onOpen,
}: {
  card: BoardCard;
  href: string;
  onOpen: () => void;
}) {
  const t = useTranslations('Board');
  const format = useFormatter();
  // Every minute: « En retard » appears at midnight on a page left open.
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';
  const done = card.checklist.filter((item) => item.done).length;
  const total = card.checklist.length;
  const described = richTextPlainText(card.description).trim() !== '';

  let due = null;
  if (card.dueDate !== null) {
    const date = new Date(card.dueDate);
    const year = (d: Date) => format.dateTime(d, { year: 'numeric' });
    const text = format.dateTime(date, {
      day: 'numeric',
      month: 'short',
      ...(year(date) === year(now) ? {} : { year: 'numeric' }),
    });
    due = isOverdue(card.dueDate, now, timeZone) ? (
      <span className="inline-flex items-center gap-1 text-danger">
        <Clock aria-hidden strokeWidth={1.75} className={icon} />
        {t('overdue', { date: text })}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1">
        <CalendarDays aria-hidden strokeWidth={1.75} className={icon} />
        <span className="sr-only">{t('due')} </span>
        {text}
      </span>
    );
  }

  return (
    <li className="card-relief relative mb-[3px] flex flex-col gap-2 rounded-lg border border-edge bg-card px-3 py-2.5 text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
      <Link
        href={href}
        scroll={false}
        data-card-id={card.id}
        onClick={(event: MouseEvent) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          onOpen();
        }}
        className="text-sm/5 font-semibold text-ink no-underline wrap-anywhere outline-hidden after:absolute after:inset-0 after:rounded-lg"
      >
        {card.title}
      </Link>
      {(card.priority !== null || due || total > 0 || described) && (
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs/4 font-semibold text-ink-muted">
          {card.priority !== null && (
            <Badge tone={TONES[card.priority]}>
              {t(`priority${card.priority}`)}
            </Badge>
          )}
          {due}
          {total > 0 && (
            <span
              className={cn(
                'inline-flex items-center gap-1',
                done === total && 'text-brand-text',
              )}
            >
              <SquareCheck aria-hidden strokeWidth={1.75} className={icon} />
              <span className="sr-only">{t('checklist')} </span>
              {`${done}/${total}`}
            </span>
          )}
          {described && (
            <span
              className="inline-flex items-center"
              title={t('hasDescription')}
            >
              <AlignLeft aria-hidden strokeWidth={1.75} className={icon} />
              <span className="sr-only">{t('hasDescription')}</span>
            </span>
          )}
        </span>
      )}
    </li>
  );
}
