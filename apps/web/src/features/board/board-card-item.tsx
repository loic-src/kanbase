'use client';

import {
  richTextPlainText,
  type BoardMember,
  type Priority,
} from '@kanbase/shared';
import { AlignLeft, CalendarDays, Check, Clock } from 'lucide-react';
import { useFormatter, useNow, useTimeZone, useTranslations } from 'next-intl';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Link from 'next/link';
import { createContext, use, useRef, type MouseEvent } from 'react';
import { AvatarStack } from '../../components/ui/avatar';
import { Badge } from '../../components/ui/badge';
import { Highlighted } from '../../components/ui/highlighted';
import { cn } from '../../lib/utils';
import { displayName, initials } from '../account/initials';
import type { BoardCard } from './card-filter';
import { DescriptionMatch } from './description-match';
import { motion } from './drag-motion';
import { dueSoon, isOverdue } from './due-date';

/** The badge tone of each priority. */
export const PRIORITY_TONES = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
} as const satisfies Record<Priority, string>;

const icon = 'size-3.5 shrink-0';

/** The card filter's text, marked in the titles of the cards shown. */
export const CardQuery = createContext('');

/** Who a card can be assigned to; nobody on a board of one's own only. */
export const BoardPeople = createContext<BoardMember[]>([]);

const isDescribed = (card: BoardCard) =>
  richTextPlainText(card.description).trim() !== '';

/** A date or a checklist; without them, the rest goes beside the title. */
const hasDetails = (card: BoardCard) =>
  card.dueDate !== null || card.checklist.length > 0;

/** The people a card is assigned to: two avatars, then how many more. */
function CardAssignees({ card }: { card: BoardCard }) {
  const t = useTranslations('Board');
  const format = useFormatter();
  const people = use(BoardPeople).filter(({ id }) =>
    card.assigneeIds?.includes(id),
  );
  if (people.length === 0) return null;
  return (
    <span className="ml-auto shrink-0">
      <span className="sr-only">
        {t('assignedTo', { names: format.list(people.map(displayName)) })}
      </span>
      <AvatarStack
        size="sm"
        max={2}
        people={people.map((person) => ({
          id: person.id,
          initials: initials(person),
        }))}
      />
    </span>
  );
}

/** Two lines at most, but whole while searching: the match may be further. */
function CardTitle({ title }: { title: string }) {
  const query = use(CardQuery);
  return (
    <span className={cn(!query && 'line-clamp-2')}>
      <Highlighted text={title} query={query} />
    </span>
  );
}

/** Above the title for the eye, after it for a screen reader. */
function CardPriority({ priority }: { priority: Priority | null }) {
  const t = useTranslations('Board');
  if (priority === null) return null;
  return (
    <span className="order-first flex">
      <Badge tone={PRIORITY_TONES[priority]}>{t(`priority${priority}`)}</Badge>
    </span>
  );
}

/** A sign of a description, then the card's people, at the end of a line. */
function CardSigns({ card }: { card: BoardCard }) {
  const t = useTranslations('Board');
  return (
    <>
      {isDescribed(card) && (
        <span
          className="inline-flex items-center text-ink-muted"
          title={t('hasDescription')}
        >
          <AlignLeft aria-hidden strokeWidth={1.75} className={icon} />
          <span className="sr-only">{t('hasDescription')}</span>
        </span>
      )}
      <CardAssignees card={card} />
    </>
  );
}

/** A ring that fills with the items done, then a check once they all are. */
function ChecklistRing({ done, total }: { done: number; total: number }) {
  if (done === total)
    return (
      <span
        aria-hidden
        className="flex size-3.5 shrink-0 items-center justify-center rounded-full bg-brand text-primary-foreground"
      >
        <Check strokeWidth={3.5} className="size-2.5" />
      </span>
    );
  const circle = { cx: 8, cy: 8, r: 6, strokeWidth: 2.5, fill: 'none' };
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-3.5 shrink-0 -rotate-90"
    >
      <circle {...circle} className="stroke-line-strong/45" />
      <circle
        {...circle}
        pathLength={total}
        strokeDasharray={`${done} ${total}`}
        className="stroke-brand-text"
      />
    </svg>
  );
}

/** Closer than this to today, a date needs no year. */
const HALF_A_YEAR = 183 * 24 * 60 * 60 * 1000;

/**
 * A card's details (no line without a date nor a checklist): due date,
 * checklist progress, a sign of a description, then its people. In a `done`
 * list, the date is a plain one: nothing is late anymore.
 */
function CardMeta({
  card,
  done: finished,
}: {
  card: BoardCard;
  done: boolean;
}) {
  const t = useTranslations('Board');
  const format = useFormatter();
  // Every minute: a date turns overdue at midnight on a page left open.
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';
  const done = card.checklist.filter((item) => item.done).length;
  const total = card.checklist.length;

  let due = null;
  if (card.dueDate !== null) {
    const date = new Date(card.dueDate);
    const year = (d: Date) => format.dateTime(d, { year: 'numeric' });
    const near =
      year(date) === year(now) ||
      Math.abs(date.getTime() - now.getTime()) < HALF_A_YEAR;
    const text = format.dateTime(date, {
      day: 'numeric',
      month: 'short',
      ...(near ? {} : { year: 'numeric' }),
    });
    const soon = finished ? null : dueSoon(card.dueDate, now, timeZone);
    const overdue = !finished && isOverdue(card.dueDate, now, timeZone);
    const Icon = overdue ? Clock : CalendarDays;
    due = (
      <span
        className={cn(
          'inline-flex items-center gap-1',
          overdue && 'text-danger',
          soon && 'text-due-soon',
        )}
      >
        <Icon aria-hidden strokeWidth={1.75} className={icon} />
        <span className="sr-only">{t(overdue ? 'overdue' : 'due')} </span>
        <span>{soon ? t(soon) : text}</span>
      </span>
    );
  }

  if (!hasDetails(card)) return null;
  return (
    <span className="flex min-h-6 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs/4 font-semibold text-ink-muted">
      {due}
      {total > 0 && (
        <span
          className={cn(
            'inline-flex items-center gap-1',
            done === total && 'text-brand-text',
          )}
        >
          <ChecklistRing done={done} total={total} />
          <span className="sr-only">{t('checklist')} </span>
          {`${done}/${total}`}
        </span>
      )}
      <CardSigns card={card} />
    </span>
  );
}

const face = 'relative mb-[3px] flex flex-col gap-1.5 rounded-lg text-ink';
// At rest; lifted or dashed, the border is 2 px wide (the padding 1 px less).
const resting = 'border border-edge bg-card px-3 py-2.5 card-relief';
const thick = 'px-[11px] py-[9px]';

/**
 * A card in its list (design system kb-card): its priority, its title, then
 * its details.
 * Its title is a link to the card's address that covers the whole card: a
 * click opens the modal in place (`onOpen`), a middle click or Ctrl+click a
 * new tab. It is dragged by the whole card (Space then the arrows from the
 * keyboard); while it is, its place shows where it will land.
 */
export function BoardCardItem({
  card,
  done = false,
  href,
  onOpen,
}: {
  card: BoardCard;
  /** Whether its list holds finished cards. */
  done?: boolean;
  href: string;
  onOpen: () => void;
}) {
  const t = useTranslations('Board');
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: 'card' },
    attributes: { roleDescription: t('dragCard') },
  });
  // Touched last (not clicked): a long press, not a right click.
  const touched = useRef(false);

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: motion() ? transition : undefined,
      }}
      className={cn(
        face,
        'touch-manipulation has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
        isDragging ? cn('drag-drop', thick) : resting,
      )}
    >
      <span className="flex items-center gap-2">
        <Link
          href={href}
          scroll={false}
          data-card-id={card.id}
          aria-roledescription={attributes['aria-roledescription']}
          aria-describedby={attributes['aria-describedby']}
          {...listeners}
          // A long press on a touch screen drags the card: no link menu
          // (iOS, Android), which would cancel the drag.
          onTouchStart={(event) => {
            touched.current = true;
            listeners?.onTouchStart?.(event);
          }}
          onMouseDown={(event) => {
            touched.current = false;
            listeners?.onMouseDown?.(event);
          }}
          onContextMenu={(event) => {
            if (touched.current) event.preventDefault();
          }}
          onClick={(event: MouseEvent) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            onOpen();
          }}
          className="min-w-0 flex-1 text-sm/5 font-semibold text-ink no-underline wrap-anywhere outline-hidden [-webkit-touch-callout:none] after:absolute after:inset-0 after:rounded-lg"
        >
          <CardTitle title={card.title} />
        </Link>
        {!hasDetails(card) && <CardSigns card={card} />}
      </span>
      <DescriptionMatch description={card.description} query={use(CardQuery)} />
      <CardMeta card={card} done={done} />
      <CardPriority priority={card.priority} />
    </li>
  );
}

/**
 * The lifted copy of a card that follows the pointer while it is dragged,
 * or, `flat`, a card in a lifted list.
 */
export function CardPreview({
  card,
  done = false,
  flat = false,
}: {
  card: BoardCard;
  done?: boolean;
  flat?: boolean;
}) {
  return (
    <div
      className={cn(face, flat ? resting : cn('card-dragging bg-card', thick))}
    >
      <span className="flex items-center gap-2 text-sm/5 font-semibold">
        <span className="min-w-0 flex-1 wrap-anywhere">
          <CardTitle title={card.title} />
        </span>
        {!hasDetails(card) && <CardSigns card={card} />}
      </span>
      <CardMeta card={card} done={done} />
      <CardPriority priority={card.priority} />
    </div>
  );
}
