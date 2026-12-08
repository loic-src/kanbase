import { CircleAlert } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type TextareaFieldProps = ComponentProps<'textarea'> & {
  /** The label, with anything after it (e.g. « (facultatif) »). */
  label: ReactNode;
  error?: ReactNode;
  /** Shown under the field, on the right (kb-counter), e.g. « 81 / 280 ». */
  counter?: string;
};

/** A labelled small textarea with its counter (design system kb-textarea--sm). */
export function TextareaField({
  label,
  error,
  counter,
  className,
  id,
  ...props
}: TextareaFieldProps) {
  const autoId = useId();
  const fieldId = id ?? `${autoId}-textarea`;
  const errorId = `${autoId}-error`;

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      <label
        htmlFor={fieldId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined ? undefined : errorId}
        className={cn(
          'block min-h-16 w-full resize-y rounded-md border bg-card px-2.5 py-2 text-sm/5 text-ink placeholder:text-ink-muted focus:outline-2 focus:outline-offset-1 focus:outline-brand',
          error === undefined ? 'border-line-strong' : 'border-danger',
        )}
        {...props}
      />
      <div className="mt-1 flex items-start gap-2">
        {error !== undefined && (
          <p
            id={errorId}
            className="m-0 flex items-center gap-1 text-xs font-semibold text-danger"
          >
            <CircleAlert aria-hidden strokeWidth={1.75} className="size-3.5" />
            {error}
          </p>
        )}
        {counter !== undefined && (
          <span className="ml-auto text-xs font-semibold text-ink-muted tabular-nums">
            {counter}
          </span>
        )}
      </div>
    </div>
  );
}
