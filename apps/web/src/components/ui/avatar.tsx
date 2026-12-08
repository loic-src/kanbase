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
