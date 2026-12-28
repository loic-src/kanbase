import { Info as InfoIcon, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Something to know before going on: Alert's calm counterpart, only its icon
 * in turquoise. Its actions are links (Button's `link`).
 */
export function Info({
  icon: Icon = InfoIcon,
  children,
}: {
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-column p-3 text-sm/5 text-ink">
      <span
        aria-hidden
        className="flex size-7.5 shrink-0 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--brand-text)_14%,var(--card))] text-brand-text"
      >
        <Icon strokeWidth={1.75} className="size-4" />
      </span>
      {/* As tall as the icon: a single line sits at its middle. */}
      <div className="flex min-h-7.5 min-w-0 flex-1 flex-col justify-center wrap-anywhere">
        {children}
      </div>
    </div>
  );
}
