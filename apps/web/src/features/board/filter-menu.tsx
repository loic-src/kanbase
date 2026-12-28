'use client';

import type { BoardMember, Priority } from '@kanbase/shared';
import { Check, ListFilter, UserRound, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, type ReactNode } from 'react';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover';
import { cn } from '../../lib/utils';
import { displayName, initials } from '../account/initials';
import { NO_FILTER, NOBODY, type CardFilter } from './card-filter';

const PRIORITIES = {
  HIGH: 'bg-priority-high-bg text-priority-high-text',
  MEDIUM: 'bg-priority-medium-bg text-priority-medium-text',
  LOW: 'bg-priority-low-bg text-priority-low-text',
} as const satisfies Record<Priority, string>;

type Choices = Pick<CardFilter, 'priorities' | 'people'>;

const toggled = <T,>(set: ReadonlySet<T>, item: T): ReadonlySet<T> => {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
};

/** "Léa", or "Léa B." when someone else on the board is called Léa too. */
function shortName(person: BoardMember, members: BoardMember[]): string {
  const first = person.firstName.trim();
  const last = person.lastName.trim();
  const shared = members.some(
    (other) => other.id !== person.id && other.firstName.trim() === first,
  );
  return first && last && shared
    ? `${first} ${last.charAt(0).toUpperCase()}.`
    : first || displayName(person);
}

const heading = 'text-xs/4 font-semibold text-ink-muted';

/** One of the people: their avatar over a short name, ringed once chosen. */
function PersonToggle({
  name,
  label,
  pressed,
  onToggle,
  children,
}: {
  name: string;
  /** Their full name, when `name` is a short one. */
  label?: string;
  pressed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onToggle}
      className="group flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-md border-0 bg-transparent px-0.5 pt-2 pb-1.5 text-ink-muted hover:bg-column hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand aria-pressed:bg-column aria-pressed:text-ink"
    >
      <span className="rounded-full ring-brand-text ring-offset-2 ring-offset-column group-aria-pressed:ring-2">
        {children}
      </span>
      <span className="max-w-full truncate text-xs/4 font-semibold">
        {name}
      </span>
    </button>
  );
}

/**
 * The board's filters behind one button, which says how many are active:
 * priorities, then the people on a shared board (oneself and "Nobody"
 * first). Several can be chosen in each; none means all.
 */
export function FilterMenu({
  members,
  userId,
  value,
  onValueChange,
}: {
  /** Nobody on a board of one's own only. */
  members: BoardMember[];
  userId: string;
  value: Choices;
  onValueChange: (value: Choices) => void;
}) {
  const t = useTranslations('Board');
  const priorityId = useId();
  const peopleId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const { priorities, people } = value;
  const active = priorities.size + people.size;

  const person = (id: string) => ({
    pressed: people.has(id),
    onToggle: () => onValueChange({ priorities, people: toggled(people, id) }),
  });
  const ofMember = (member: BoardMember) => (
    <PersonToggle
      key={member.id}
      name={member.id === userId ? t('filterMe') : shortName(member, members)}
      label={member.id === userId ? undefined : displayName(member)}
      {...person(member.id)}
    >
      <Avatar personId={member.id} initials={initials(member)} />
    </PersonToggle>
  );

  return (
    <div className="flex items-center gap-1">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            ref={trigger}
            aria-label={
              active > 0 ? t('filterActive', { count: active }) : undefined
            }
            className={cn(active > 0 && 'border-brand-text')}
          >
            <ListFilter aria-hidden strokeWidth={1.75} />
            {t('filter')}
            {active > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs/4 font-bold text-primary-foreground tabular-nums">
                {active}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={t('filter')}
          align="end"
          collisionPadding={16}
          className="flex max-h-(--radix-popover-content-available-height) w-75 flex-col gap-4 overflow-y-auto p-3"
        >
          <fieldset
            aria-labelledby={priorityId}
            className="m-0 min-w-0 border-0 p-0"
          >
            <div id={priorityId} className={cn(heading, 'mb-2 px-1')}>
              {t('priority')}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(PRIORITIES) as Priority[]).map((priority) => (
                <button
                  key={priority}
                  type="button"
                  aria-pressed={priorities.has(priority)}
                  onClick={() =>
                    onValueChange({
                      priorities: toggled(priorities, priority),
                      people,
                    })
                  }
                  className={cn(
                    'group inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border-[1.5px] border-transparent text-[13px]/[18px] font-semibold hover:brightness-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-pressed:border-current',
                    PRIORITIES[priority],
                  )}
                >
                  <Check
                    aria-hidden
                    strokeWidth={2.25}
                    className="hidden size-3.5 shrink-0 group-aria-pressed:block"
                  />
                  {t(`priority${priority}`)}
                </button>
              ))}
            </div>
          </fieldset>
          {members.length > 0 && (
            <fieldset
              aria-labelledby={peopleId}
              className="m-0 min-w-0 border-0 p-0"
            >
              <div id={peopleId} className={cn(heading, 'mb-1 px-1')}>
                {t('filterPeople')}
              </div>
              {/* Three rows, the last one cut: there is more below. */}
              <div className="grid max-h-45 grid-cols-4 gap-1 overflow-y-auto">
                {members.filter(({ id }) => id === userId).map(ofMember)}
                <PersonToggle name={t('filterNobody')} {...person(NOBODY)}>
                  <span className="flex size-8 items-center justify-center rounded-full border border-dashed border-line-strong">
                    <UserRound
                      aria-hidden
                      strokeWidth={1.75}
                      className="size-4"
                    />
                  </span>
                </PersonToggle>
                {members.filter(({ id }) => id !== userId).map(ofMember)}
              </div>
            </fieldset>
          )}
        </PopoverContent>
      </Popover>
      {active > 0 && (
        <Button
          variant="ghost"
          icon
          aria-label={t('clearFilters')}
          title={t('clearFilters')}
          onClick={() => {
            onValueChange(NO_FILTER);
            // This button goes away with the filters.
            trigger.current?.focus();
          }}
        >
          <X aria-hidden strokeWidth={1.75} />
        </Button>
      )}
    </div>
  );
}
