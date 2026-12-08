import { CircleAlert, Clock } from 'lucide-react';
import type { ReactNode } from 'react';

const ICONS = { error: CircleAlert, clock: Clock };

/** A form-level error, read out as soon as it appears (design system Alert). */
export function Alert({
  icon = 'error',
  children,
}: {
  icon?: keyof typeof ICONS;
  children: ReactNode;
}) {
  const Icon = ICONS[icon];
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm/5 text-ink"
    >
      <Icon
        aria-hidden
        strokeWidth={1.75}
        className="mt-0.5 size-4 shrink-0 text-danger"
      />
      <div>{children}</div>
    </div>
  );
}
