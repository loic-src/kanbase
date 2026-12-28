'use client';

import {
  richTextPlainText,
  type BoardMember,
  type Priority,
} from '@kanbase/shared';
import { AlignLeft, CalendarDays, Clock, SquareCheck } from 'lucide-react';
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

const hasDetails = (card: BoardCard) =>
  card.priority !== null ||
  card.dueDate !== null ||
  card.checklist.length > 0 ||
  isDescribed(card);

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

function CardTitle({ title }: { title: string }) {
  return <Highlighted text={title} query={use(CardQuery)} />;
}

/**
 * A card's details (no line without any): priority (optional), due date,
 * checklist progress and a sign of a description, then its people.
 */
function CardMeta({ card }: { card: BoardCard }) {
  const t = useTranslations('Board');
  const format = useFormatter();
  // Every minute: "Overdue" appears at midnight on a page left open.
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';
  const done = card.checklist.filter((item) => item.done).length;
  const total = card.checklist.length;
  const described = isDescribed(card);

  let due = null;
  if (card.dueDate !== null) {
    const date = new Date(card.dueDate);
    const year = (d: Date) => format.dateTime(d, { year: 'numeric' });
    const text = format.dateTime(date, {
      day: 'numeric',
      month: 'short',
      ...(year(date) === year(now) ? {} : { year: 'numeric' }),
    });
    const soon = dueSoon(card.dueDate, now, timeZone);
    due = isOverdue(card.dueDate, now, timeZone) ? (
      <span className="inline-flex items-center gap-1 text-danger">
        <Clock aria-hidden strokeWidth={1.75} className={icon} />
        {t('overdue', { date: text })}
      </span>
    ) : (
      <span
        className={cn(
          'inline-flex items-center gap-1',
          soon && 'text-due-soon',
        )}
      >
        <CalendarDays aria-hidden strokeWidth={1.75} className={icon} />
        <span className="sr-only">{t('due')} </span>
        {soon ? t(soon) : text}
      </span>
    );
  }

  if (!hasDetails(card)) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs/4 font-semibold text-ink-muted">
      {card.priority !== null && (
        <Badge tone={PRIORITY_TONES[card.priority]}>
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
        <span className="inline-flex items-center" title={t('hasDescription')}>
          <AlignLeft aria-hidden strokeWidth={1.75} className={icon} />
          <span className="sr-only">{t('hasDescription')}</span>
        </span>
      )}
      <CardAssignees card={card} />
    </span>
  );
}

const face = 'relative mb-[3px] flex flex-col gap-2 rounded-lg text-ink';
// At rest; lifted or dashed, the border is 2 px wide (the padding 1 px less).
const resting = 'border border-edge bg-card px-3 py-2.5 card-relief';
const thick = 'px-[11px] py-[9px]';

/**
 * A card in its list (design system kb-card): its title, then its details.
 * Its title is a link to the card's address that covers the whole card: a
 * click opens the modal in place (`onOpen`), a middle click or Ctrl+click a
 * new tab. It is dragged by the whole card (Space then the arrows from the
 * keyboard); while it is, its place shows where it will land.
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
          className="min-w-0 text-sm/5 font-semibold text-ink no-underline wrap-anywhere outline-hidden [-webkit-touch-callout:none] after:absolute after:inset-0 after:rounded-lg"
        >
          <CardTitle title={card.title} />
        </Link>
        {!hasDetails(card) && <CardAssignees card={card} />}
      </span>
      <DescriptionMatch description={card.description} query={use(CardQuery)} />
      <CardMeta card={card} />
    </li>
  );
}

/**
 * The lifted copy of a card that follows the pointer while it is dragged,
 * or, `flat`, a card in a lifted list.
 */
export function CardPreview({
  card,
  flat = false,
}: {
  card: BoardCard;
  flat?: boolean;
}) {
  return (
    <div
      className={cn(face, flat ? resting : cn('card-dragging bg-card', thick))}
    >
      <span className="flex items-center gap-2 text-sm/5 font-semibold">
        <span className="min-w-0 wrap-anywhere">
          <CardTitle title={card.title} />
        </span>
        {!hasDetails(card) && <CardAssignees card={card} />}
      </span>
      <CardMeta card={card} />
    </div>
  );
}
