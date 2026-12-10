import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * A section of the card modal's main column (design system kb-section):
 * an icon, an h3 title, then whatever its head shows on the right (a
 * count, a button), and its content.
 */
export function CardSection({
  icon: Icon,
  title,
  titleId,
  aside,
  children,
}: {
  icon: LucideIcon;
  title: string;
  titleId: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <div className="flex min-h-7 items-center gap-2">
        <Icon
          aria-hidden
          strokeWidth={1.75}
          className="size-4 shrink-0 text-ink-muted"
        />
        <h3 id={titleId} className="m-0 flex-1 text-[15px]/5 font-bold">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
