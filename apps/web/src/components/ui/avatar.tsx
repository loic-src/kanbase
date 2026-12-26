import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/** Design system kb-avatar: initials on brand, with a 2 px side. */
const avatarVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-full bg-brand font-bold tracking-[0.02em] text-primary-foreground uppercase shadow-avatar select-none',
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
  initials,
  size,
  className,
}: { initials: string; className?: string } & VariantProps<
  typeof avatarVariants
>) {
  return (
    <span aria-hidden className={cn(avatarVariants({ size }), className)}>
      {initials}
    </span>
  );
}

/** Several people, one over the other; past `max`, "+N". Decorative. */
export function AvatarStack({
  people,
  max = 4,
}: {
  people: Array<{ id: string; initials: string }>;
  max?: number;
}) {
  const over = 'text-xs ring-2 ring-paper not-first:-ml-1';
  return (
    <span aria-hidden className="flex">
      {people.slice(0, max).map(({ id, initials }) => (
        <Avatar key={id} initials={initials} className={over} />
      ))}
      {people.length > max && (
        <Avatar
          initials={`+${people.length - max}`}
          className={cn(over, 'bg-column text-ink-muted shadow-none')}
        />
      )}
    </span>
  );
}
