import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * Design system kb-list__count: a small raised block holding a count, next
 * to a title (lists, Mes tableaux). Corners on the 4 px radius (the design
 * system draws 6 px, outside the radius scale). 1 px of top padding centres
 * the digits, which sit high in their line box.
 */
export function Count({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-sm border border-edge bg-card px-1.5 pt-px text-xs/4 font-bold text-ink tabular-nums shadow-[0_1.5px_0_var(--edge)]',
        className,
      )}
    >
      {children}
    </span>
  );
}
