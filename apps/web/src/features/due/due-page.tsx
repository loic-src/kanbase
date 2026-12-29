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
        className="flex-1 bg-dots px-6 pt-6 pb-10"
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
          <div className="@container max-w-215">
            {/* One grid for all the groups: their columns line up, each as
                wide as its longest text, the title taking the rest. */}
            <div className="flex flex-col gap-4 @3xl:grid @3xl:gap-x-7 @3xl:grid-cols-[minmax(0,1fr)_auto_auto_fit-content(--spacing(48))_fit-content(--spacing(32))]">
              {shown.map((name) => (
                <DueSection key={name} name={name} cards={groups[name]} />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/** Lays its content in the columns of the page's grid, once wide enough. */
const subgrid = '@3xl:col-span-full @3xl:grid @3xl:grid-cols-subgrid';

/** The cards of one group, under its name and their number. */
function DueSection({ name, cards }: { name: DueGroup; cards: DueCard[] }) {
  const t = useTranslations('Due');
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        subgrid,
        'overflow-hidden rounded-lg border border-line bg-card text-ink',
      )}
    >
      <div className="col-span-full flex items-center gap-2.5 border-b border-line bg-column px-4 py-2.5">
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
      <ul className={cn(subgrid, 'm-0 list-none divide-y divide-line p-0')}>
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
 * A card: its title (a link that covers the row), priority, date, board and
 * list. In columns when the section is wide enough, else under the title.
 */
function DueRow({ card, dated }: { card: DueCard; dated: boolean }) {
  const t = useTranslations('Board');
  const queryClient = useQueryClient();
  const { board, title: listTitle, color } = card.list;
  return (
    <li className="relative @3xl:col-span-full @3xl:grid-cols-subgrid flex flex-col gap-1.5 px-4 py-2.5 text-xs/4 font-semibold text-ink-muted hover:bg-column-soft has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-brand @3xl:grid @3xl:gap-x-7 @3xl:items-center">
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
        className="min-w-0 text-sm/5 font-semibold text-ink no-underline wrap-anywhere outline-hidden after:absolute after:inset-0"
      >
        {card.title}
      </Link>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 @3xl:contents">
        <span className="flex empty:hidden @3xl:empty:flex">
          {card.priority && (
            <Badge tone={PRIORITY_TONES[card.priority]}>
              {t(`priority${card.priority}`)}
            </Badge>
          )}
        </span>
        <span className="flex whitespace-nowrap empty:hidden @3xl:empty:flex">
          {dated && <DueLabel dueDate={card.dueDate} />}
        </span>
        <span className="flex max-w-full min-w-0 items-center gap-3 font-medium @3xl:contents">
          <span className="flex min-w-0 items-center gap-1.5 @3xl:font-medium">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: `var(--board-${colorHue(board.color)})`,
              }}
            />
            <span className="truncate">{board.title}</span>
          </span>
          {/* Beside a long board name, the list keeps up to half the line. */}
          <span className="flex max-w-1/2 min-w-0 shrink-0 items-center gap-1.5 @3xl:max-w-none @3xl:font-medium">
            {color && (
              <span
                aria-hidden
                // Positioned, it would sit over the row's link.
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
    </li>
  );
}
