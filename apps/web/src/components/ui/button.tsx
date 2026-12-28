import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import {
  Children,
  isValidElement,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/utils';

const variants = cva(
  [
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap',
    'h-9 rounded-md border border-transparent bg-transparent px-3.5 text-sm/5 font-semibold text-ink',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    'disabled:cursor-default disabled:opacity-70 disabled:aria-busy:cursor-progress',
    '[&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-brand text-primary-foreground shadow-raised-brand transition-[translate,box-shadow] duration-120 not-disabled:hover:bg-brand-hover not-disabled:active:translate-y-0.5 not-disabled:active:shadow-pressed',
        secondary:
          'border-edge-strong bg-card shadow-raised transition-[translate,box-shadow] duration-120 not-disabled:hover:bg-column not-disabled:active:translate-y-0.5 not-disabled:active:shadow-pressed',
        ghost:
          'text-ink-muted not-disabled:hover:bg-column not-disabled:hover:text-ink',
        // A side action after a sentence: reads as a link, still 28 px high.
        link: 'text-brand-text underline decoration-brand-text/40 underline-offset-3 not-disabled:hover:decoration-current',
        danger: 'border-danger text-danger',
        'danger-solid':
          'bg-danger text-card not-disabled:hover:brightness-[0.94]',
      },
      size: {
        sm: 'h-7 px-2 text-[13px]',
        md: '',
        lg: 'h-10 w-full text-[15px]',
      },
      icon: { true: 'w-9 px-0', false: '' },
    },
    compoundVariants: [
      { size: 'sm', icon: true, className: 'w-7' },
      { variant: 'link', className: 'h-7 px-0 text-[13px]' },
    ],
    defaultVariants: { variant: 'secondary', size: 'md', icon: false },
  },
);

/**
 * Design system kb-btn (also for links that look like buttons). Merged so the
 * variant (and `className`) replaces the base background and text: unmerged,
 * the CSS order decides, and `bg-transparent` beat `bg-brand`.
 */
export function buttonVariants(props?: Parameters<typeof variants>[0]): string {
  return cn(variants(props));
}

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof variants> & {
    /** Waiting for an answer: disabled, announced busy, spinner as icon. */
    busy?: boolean;
  };

/** While busy, the leading icon (or nothing) gives way to a spinner. */
function withSpinner(children: ReactNode): ReactNode {
  const [first, ...rest] = Children.toArray(children);
  const spinner = (
    <LoaderCircle
      key="spinner"
      aria-hidden
      strokeWidth={1.75}
      className="animate-[spin_0.8s_linear_infinite] motion-reduce:animate-[spin_2.4s_linear_infinite]"
    />
  );
  return isValidElement(first) ? [spinner, ...rest] : [spinner, first, ...rest];
}

export function Button({
  variant,
  size,
  icon,
  busy = false,
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={buttonVariants({ variant, size, icon, className })}
      {...props}
    >
      {busy ? withSpinner(children) : children}
    </button>
  );
}
