import { cva } from 'class-variance-authority';
import { CircleAlert } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Design system kb-field: the box around the input. */
export const fieldBoxVariants = cva(
  [
    'flex items-center gap-2 rounded-md border bg-card px-2.5 text-ink-muted',
    'focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand',
    '[&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      size: { md: 'h-9 [&>button]:-mr-1.5', lg: 'h-10 [&>button]:-mr-1' },
      invalid: { true: 'border-danger', false: 'border-line-strong' },
    },
  },
);

export type TextFieldProps = Omit<ComponentProps<'input'>, 'size'> & {
  label: string;
  /** Help under the field, replaced by the error when there is one. */
  hint?: string;
  error?: ReactNode;
  size?: 'md' | 'lg';
  /** After the input, inside the box (e.g. a button). */
  end?: ReactNode;
};

/** A labelled input with its hint or error (design system Field). */
export function TextField({
  label,
  hint,
  error,
  size = 'md',
  end,
  className,
  id,
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const messageId = `${autoId}-message`;
  const message = error ?? hint;

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {label}
      </label>
      <div className={fieldBoxVariants({ size, invalid: error !== undefined })}>
        <input
          id={inputId}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={message === undefined ? undefined : messageId}
          className="min-w-0 flex-1 border-0 bg-transparent text-sm/5 text-ink outline-0 placeholder:text-ink-muted"
          {...props}
        />
        {end}
      </div>
      {message !== undefined && (
        <p
          id={messageId}
          className={cn(
            'mt-1.5 flex items-center gap-1 text-xs text-ink-muted',
            error !== undefined && 'font-semibold text-danger',
          )}
        >
          {error !== undefined && (
            <CircleAlert aria-hidden strokeWidth={1.75} className="size-3.5" />
          )}
          {message}
        </p>
      )}
    </div>
  );
}
