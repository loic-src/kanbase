import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Design system kb-badge: a priority, in its muted colour. */
const badgeVariants = cva(
  'inline-flex h-5 items-center rounded-sm px-1.5 text-xs/4 font-semibold whitespace-nowrap',
  {
    variants: {
      tone: {
        high: 'bg-priority-high-bg text-priority-high-text',
        medium: 'bg-priority-medium-bg text-priority-medium-text',
        low: 'bg-priority-low-bg text-priority-low-text',
      },
    },
  },
);

export function Badge({
  tone,
  children,
  className,
}: VariantProps<typeof badgeVariants> & {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn(badgeVariants({ tone }), className)}>{children}</span>
  );
}
