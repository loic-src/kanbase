import { cn } from '../../lib/utils';

/**
 * Design system kb-seg: a row of toggle buttons, one pressed, on a column
 * track (e.g. the priority filter).
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
}: {
  label: string;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset
      aria-label={label}
      className={cn(
        'm-0 inline-flex min-w-0 gap-0.5 rounded-md border-0 bg-column p-[3px]',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onValueChange(option.value)}
          className={cn(
            'h-7 cursor-pointer rounded-sm disabled:cursor-not-allowed disabled:opacity-50 border border-transparent bg-transparent px-2.5 text-[13px]/[18px] font-semibold text-ink-muted',
            'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
            'aria-pressed:border-line aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-[0_2px_0_var(--edge)]',
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
