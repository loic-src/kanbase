import { Info as InfoIcon, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Something to know before going on: the turquoise counterpart of Alert. */
export function Info({
  icon: Icon = InfoIcon,
  children,
}: {
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-brand-text/35 bg-brand-text/10 px-3 py-2.5 text-sm/5 text-ink">
      <Icon
        aria-hidden
        strokeWidth={1.75}
        className="mt-0.5 size-4 shrink-0 text-brand-text"
      />
      <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
    </div>
  );
}
