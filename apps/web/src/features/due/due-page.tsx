'use client';

import type { DueCard } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useId, type CSSProperties } from 'react';
import { Badge } from '../../components/ui/badge';
import { Count } from '../../components/ui/count';
import { ApiError } from '../../lib/api';
import { colorHue } from '../../lib/colors';
import { cn } from '../../lib/utils';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { PRIORITY_TONES } from '../board/board-card-item';
import { DueLabel } from '../board/due-label';
import { boardKey } from '../boards/queries';
import { DUE_GROUPS, type DueGroup } from './due-groups';
import { useDueGroups } from './queries';

/**
 * "Due soon": the cards overdue or due within seven days on all the user's
 * boards, by day. Each opens on its board.
 */
export function DuePage() {
  const t = useTranslations('Due');
  const { data: user, error: meError } = useMe();
  const { groups, error } = useDueGroups({ watched: true });

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = meError instanceof ApiError && meError.status === 401;
    return (
      <main aria-busy={!meError} className="min-h-screen bg-dots p-6">
        {meError && !lost && <RequestAlert error={meError} />}
      </main>
    );
  }

  const shown = groups && DUE_GROUPS.filter((name) => groups[name].length > 0);
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-line bg-paper px-6 py-5">
        <h1 className="m-0 text-2xl/9 font-extrabold tracking-tight">
          {t('title')}
        </h1>
      </div>
      <main
        aria-busy={!groups && !error}
        // Plain, not the dot grid: the groups' names sit right on it.
        className="flex-1 bg-paper px-6 pt-6 pb-10"
      >
        {/* Once the cards show, a check that fails says nothing. */}
        {error && !groups && <RequestAlert error={error} />}
        {shown?.length === 0 && (
          <div className="mx-auto flex max-w-105 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-column text-ink-muted">
              <CalendarCheck
                aria-hidden
                strokeWidth={1.75}
                className="size-7"
              />
            </span>
            <h2 className="m-0 mt-1 text-xl/[26px] font-bold">
              {t('emptyTitle')}
            </h2>
            <p className="m-0 text-sm/[22px] text-ink-muted">
              {t('emptyText')}
            </p>
          </div>
        )}
        {groups && shown && shown.length > 0 && (
          <div className="flex max-w-180 flex-col gap-6.5">
            {shown.map((name) => (
              <DueSection key={name} name={name} cards={groups[name]} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

/** The cards of one group, under its name and their number. */
function DueSection({ name, cards }: { name: DueGroup; cards: DueCard[] }) {
  const t = useTranslations('Due');
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-2.5 flex items-center gap-2 px-0.5">
        <h2
          id={titleId}
          className={cn(
            'm-0 text-[15px]/5 font-extrabold tracking-[-0.01em]',
            name === 'overdue' && 'text-danger',
          )}
        >
          {t(name)}
        </h2>
        <Count>{cards.length}</Count>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {cards.map((card) => (
          <DueRow
            key={card.id}
            card={card}
            // The group already names the day.
            dated={name === 'overdue' || name === 'week'}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * A card, drawn as on its board: its title (a link that covers it all), its
 * board and list below, its date and priority at the end.
 */
function DueRow({ card, dated }: { card: DueCard; dated: boolean }) {
  const t = useTranslations('Board');
  const queryClient = useQueryClient();
  const { board, title: listTitle, color } = card.list;
  return (
    <li className="relative flex items-center gap-3.5 rounded-lg border border-edge bg-card px-4 py-3 text-xs/4 font-medium text-ink-muted card-relief has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link
          href={`/boards/${board.id}?card=${card.id}`}
          // The board kept from an earlier visit may not have this card yet: it
          // loads again as it opens, rather than say that the card is gone.
          onClick={() =>
            void queryClient.invalidateQueries({
              queryKey: boardKey(board.id),
              refetchType: 'none',
            })
          }
          className="text-sm/5 font-semibold text-ink no-underline wrap-anywhere outline-hidden after:absolute after:inset-0 after:rounded-lg"
        >
          {card.title}
        </Link>
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          <span className="flex max-w-full min-w-0 items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: `var(--board-${colorHue(board.color)})`,
              }}
            />
            <span className="truncate">{board.title}</span>
          </span>
          <span className="flex max-w-full min-w-0 items-center gap-1.5">
            {color && (
              <span
                aria-hidden
                // Positioned, it would sit over the card's link.
                className="pointer-events-none list-slab"
                style={
                  {
                    '--list-color': `var(--list-${colorHue(color)})`,
                  } as CSSProperties
                }
              />
            )}
            <span className="truncate">{listTitle}</span>
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 font-semibold whitespace-nowrap sm:flex-row sm:items-center sm:gap-3">
        {dated && <DueLabel dueDate={card.dueDate} />}
        {/* As wide for every priority, or none: the dates line up. */}
        <span className="flex justify-end empty:hidden sm:w-17 sm:empty:flex">
          {card.priority && (
            <Badge tone={PRIORITY_TONES[card.priority]}>
              {t(`priority${card.priority}`)}
            </Badge>
          )}
        </span>
      </span>
    </li>
  );
}
