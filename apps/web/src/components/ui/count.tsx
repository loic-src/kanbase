import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * A count next to a title (lists, My boards, archives): a plain muted number,
 * without a block around it, which looked like a button.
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
        'shrink-0 text-sm/5 font-semibold tracking-normal text-ink-muted tabular-nums',
        className,
      )}
    >
      {children}
    </span>
  );
}
