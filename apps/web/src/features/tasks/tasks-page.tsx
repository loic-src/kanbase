'use client';

import type { Task } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ListChecks } from 'lucide-react';
import { useNow, useTimeZone, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useId, type CSSProperties } from 'react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Chevron } from '../../components/ui/chevron';
import { Count } from '../../components/ui/count';
import { ApiError } from '../../lib/api';
import { colorHue } from '../../lib/colors';
import { useCollapsed } from '../../lib/use-collapsed';
import { cn } from '../../lib/utils';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { PRIORITY_TONES } from '../board/board-card-item';
import { DueLabel } from '../board/due-label';
import { boardKey } from '../boards/queries';
import { useTasks } from './queries';
import { groupTasks, TASK_GROUPS, type TaskGroup } from './task-groups';

/** What the page shows, kept in its address: the Back button finds it again. */
const VIEWS = ['all', 'dated', 'undated'] as const;
type View = (typeof VIEWS)[number];

const inView = (view: View, { dueDate }: Task) =>
  view === 'all' || (view === 'dated') === (dueDate !== null);

/**
 * "My tasks": the cards the user has to do on all their boards, by day, those
 * without a date last or on their own. Each opens on its board.
 */
export function TasksPage() {
  const t = useTranslations('Tasks');
  const { data: user, error: meError } = useMe();
  const { data: tasks, error } = useTasks({ watched: true });
  // The groups move on at midnight.
  const now = useNow({ updateInterval: 60_000 });
  const timeZone = useTimeZone() ?? 'UTC';
  const asked = useSearchParams().get('view');
  const view = VIEWS.find((name) => name === asked) ?? 'all';
  const { isCollapsed, toggle } = useCollapsed(
    'kanbase-collapsed-task-groups',
    TASK_GROUPS,
  );

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = meError instanceof ApiError && meError.status === 401;
    return (
      <main aria-busy={!meError} className="min-h-screen bg-dots p-6">
        {meError && !lost && <RequestAlert error={meError} />}
      </main>
    );
  }

  const shown = tasks?.filter((task) => inView(view, task)) ?? [];
  const groups = groupTasks(shown, now, timeZone);
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-line bg-paper px-6 py-5">
        <div className="flex items-baseline gap-2.5">
          <h1 className="m-0 text-2xl/9 font-extrabold tracking-tight">
            {t('title')}
          </h1>
          {tasks && tasks.length > 0 && <Count>{tasks.length}</Count>}
        </div>
        {tasks && tasks.length > 0 && (
          <div
            role="group"
            aria-label={t('show')}
            className="mt-3 flex flex-wrap gap-1"
          >
            {VIEWS.map((name) => (
              <Button
                key={name}
                variant="ghost"
                aria-pressed={view === name}
                onClick={() =>
                  window.history.replaceState(
                    null,
                    '',
                    name === 'all' ? '/tasks' : `/tasks?view=${name}`,
                  )
                }
                className="h-8 px-2.5 aria-pressed:bg-column aria-pressed:text-ink"
              >
                {t(name)}
                <Count>
                  {tasks.filter((task) => inView(name, task)).length}
                </Count>
              </Button>
            ))}
          </div>
        )}
      </div>
      <main
        aria-busy={!tasks && !error}
        // Plain, not the dot grid: the groups' names sit right on it.
        className="flex-1 bg-paper px-6 pt-6 pb-10"
      >
        {/* Once the tasks show, a check that fails says nothing. */}
        {error && !tasks && <RequestAlert error={error} />}
        {tasks?.length === 0 && (
          <div className="mx-auto flex max-w-105 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-column text-ink-muted">
              <ListChecks aria-hidden strokeWidth={1.75} className="size-7" />
            </span>
            <h2 className="m-0 mt-1 text-xl/[26px] font-bold">
              {t('emptyTitle')}
            </h2>
            <p className="m-0 text-sm/[22px] text-ink-muted">
              {t('emptyText')}
            </p>
          </div>
        )}
        {tasks && tasks.length > 0 && shown.length === 0 && (
          <p className="m-0 text-sm/[22px] text-ink-muted">{t('noneShown')}</p>
        )}
        <div className="flex max-w-180 flex-col gap-6.5">
          {view === 'undated' && shown.length > 0 ? (
            // A single group, already named by the button pressed.
            <TaskList name="undated" tasks={shown} />
          ) : (
            TASK_GROUPS.filter((name) => groups[name].length > 0).map(
              (name) => (
                <TaskSection
                  key={name}
                  name={name}
                  tasks={groups[name]}
                  collapsed={isCollapsed(name)}
                  onToggle={() => toggle(name)}
                />
              ),
            )
          )}
        </div>
      </main>
    </div>
  );
}

/** One group: its name, which folds it, and the number of its tasks. */
function TaskSection({
  name,
  tasks,
  collapsed,
  onToggle,
}: {
  name: TaskGroup;
  tasks: Task[];
  collapsed: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations('Tasks');
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <div className="flex items-center gap-2 px-0.5">
        <h2
          id={titleId}
          className={cn(
            'm-0 text-[15px]/5 font-extrabold tracking-[-0.01em]',
            name === 'overdue' && 'text-danger',
          )}
        >
          <button
            type="button"
            aria-expanded={!collapsed}
            onClick={onToggle}
            className="-my-1 flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-0 py-1 text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Chevron
              collapsed={collapsed}
              className="size-4 shrink-0 text-ink-muted"
            />
            {t(name)}
          </button>
        </h2>
        <Count>{tasks.length}</Count>
      </div>
      {/* Always there, so that its height can slide between nothing and its own. */}
      <div
        inert={collapsed}
        className={cn(
          '-mx-2 grid transition-[grid-template-rows,margin] duration-200 ease-out',
          collapsed ? 'grid-rows-[0fr]' : '-mb-5 grid-rows-[1fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {/* Room for the cards' shadows and focus rings, which would be cut. */}
          <div className="px-2 pt-2.5 pb-5">
            <TaskList name={name} tasks={tasks} />
          </div>
        </div>
      </div>
    </section>
  );
}

function TaskList({ name, tasks }: { name: TaskGroup; tasks: Task[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          // Today and Tomorrow already name the day.
          dated={name !== 'today' && name !== 'tomorrow'}
        />
      ))}
    </ul>
  );
}

/**
 * A card, drawn as on its board: its title (a link that covers it all), its
 * board and list below, its date and priority at the end.
 */
function TaskRow({ task, dated }: { task: Task; dated: boolean }) {
  const t = useTranslations('Board');
  const queryClient = useQueryClient();
  const { board, title: listTitle, color } = task.list;
  return (
    <li className="relative flex items-center gap-3.5 rounded-lg border border-edge bg-card px-4 py-3 text-xs/4 font-medium text-ink-muted card-relief has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link
          href={`/boards/${board.id}?card=${task.id}`}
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
          {task.title}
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
            <span className="truncate">{listTitle}</span>
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 font-semibold whitespace-nowrap sm:flex-row sm:items-center sm:gap-3">
        {dated && task.dueDate && <DueLabel dueDate={task.dueDate} />}
        {/* As wide for every priority, or none: the dates line up. */}
        <span className="flex justify-end empty:hidden sm:w-17 sm:empty:flex">
          {task.priority && (
            <Badge tone={PRIORITY_TONES[task.priority]}>
              {t(`priority${task.priority}`)}
            </Badge>
          )}
        </span>
      </span>
    </li>
  );
}
