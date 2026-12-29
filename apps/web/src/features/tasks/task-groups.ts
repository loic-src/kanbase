import type { Task } from '@kanbase/shared';
import { daysUntil } from '../board/due-date';

/** The groups of "My tasks", in their order. */
export const TASK_GROUPS = [
  'overdue',
  'today',
  'tomorrow',
  'week',
  'later',
  'undated',
] as const;
export type TaskGroup = (typeof TASK_GROUPS)[number];

/** The tasks by the day they are due, in the order given; `week` ends seven days from today. */
export function groupTasks(
  tasks: Task[],
  now: Date,
  timeZone: string,
): Record<TaskGroup, Task[]> {
  const groups: Record<TaskGroup, Task[]> = {
    overdue: [],
    today: [],
    tomorrow: [],
    week: [],
    later: [],
    undated: [],
  };
  const groupOf = ({ dueDate }: Task): TaskGroup => {
    if (!dueDate) return 'undated';
    const days = daysUntil(dueDate, now, timeZone);
    if (days < 0) return 'overdue';
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    return days <= 7 ? 'week' : 'later';
  };
  for (const task of tasks) groups[groupOf(task)].push(task);
  return groups;
}
