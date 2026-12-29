import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Down while what it folds is open, a quarter turn to the right once collapsed. */
export function Chevron({
  collapsed,
  className,
}: {
  collapsed: boolean;
  className?: string;
}) {
  return (
    <ChevronDown
      aria-hidden
      strokeWidth={1.75}
      className={cn(
        'transition-transform duration-150',
        collapsed && '-rotate-90',
        className,
      )}
    />
  );
}
