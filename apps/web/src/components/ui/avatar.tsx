import { cva, type VariantProps } from 'class-variance-authority';
import type { CSSProperties } from 'react';
import { personHue } from '../../lib/colors';
import { cn } from '../../lib/utils';

/** Design system kb-avatar: white initials on the person's color, with a 2 px side. */
const avatarVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-full bg-(--badge) font-bold tracking-[0.02em] text-primary-foreground uppercase shadow-badge select-none',
  {
    variants: {
      size: {
        sm: 'size-6 text-[11px]',
        md: 'size-8 text-[13px]',
        lg: 'size-10 text-[15px]',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

/** Decorative: the button or text next to it names the person. */
export function Avatar({
  personId,
  initials,
  size,
  className,
}: { personId?: string; initials: string; className?: string } & VariantProps<
  typeof avatarVariants
>) {
  return (
    <span
      aria-hidden
      style={
        personId
          ? ({
              '--badge': `var(--board-${personHue(personId)})`,
            } as CSSProperties)
          : undefined
      }
      className={cn(avatarVariants({ size }), className)}
    >
      {initials}
    </span>
  );
}

/**
 * Several people, one over the other; past `max`, "+N". Decorative. Each is
 * ringed in the color behind: a page's header, or a card (`sm`).
 */
export function AvatarStack({
  people,
  max = 4,
  size = 'md',
}: {
  people: Array<{ id: string; initials: string }>;
  max?: number;
  size?: 'sm' | 'md';
}) {
  const over =
    size === 'sm'
      ? 'text-[10px] ring-2 ring-card not-first:-ml-0.5'
      : 'text-xs ring-2 ring-paper not-first:-ml-1';
  return (
    <span aria-hidden className="flex">
      {people.slice(0, max).map(({ id, initials }) => (
        <Avatar
          key={id}
          personId={id}
          initials={initials}
          size={size}
          className={over}
        />
      ))}
      {people.length > max && (
        <Avatar
          initials={`+${people.length - max}`}
          size={size}
          className={cn(over, 'bg-column text-ink-muted shadow-none')}
        />
      )}
    </span>
  );
}
