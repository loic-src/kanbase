import { Search, X } from 'lucide-react';
import { useRef, type KeyboardEvent, type Ref } from 'react';
import { cn } from '../../lib/utils';
import { Button } from './button';

/**
 * Design system Field with a search icon, no visible label (its label is
 * its placeholder and accessible name), and a button that clears it while
 * it holds text (the focus stays in the field). Escape clears it too.
 * With `onClear`, the button is always there and does that instead.
 */
export function SearchField({
  label,
  clearLabel,
  value,
  onValueChange,
  onClear,
  ref,
  onKeyDown,
  className,
}: {
  label: string;
  clearLabel: string;
  value: string;
  onValueChange: (value: string) => void;
  onClear?: () => void;
  ref?: Ref<HTMLInputElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const setInput = (node: HTMLInputElement | null) => {
    input.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <div
      className={cn(
        'flex h-9 items-center gap-2 rounded-md border border-line-strong bg-card px-2.5 text-ink-muted',
        'focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand',
        '[&_svg]:size-4 [&_svg]:shrink-0',
        className,
      )}
    >
      <Search aria-hidden strokeWidth={1.75} />
      <input
        ref={setInput}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onValueChange('');
          }
          onKeyDown?.(event);
        }}
        className="min-w-0 flex-1 border-0 bg-transparent text-sm/5 text-ink outline-0 placeholder:text-ink-muted [&::-webkit-search-cancel-button]:appearance-none"
      />
      {(value || onClear) && (
        <Button
          variant="ghost"
          size="sm"
          icon
          className="-mr-1.5"
          aria-label={clearLabel}
          onClick={() => {
            if (onClear) return onClear();
            onValueChange('');
            input.current?.focus();
          }}
        >
          <X aria-hidden strokeWidth={1.75} />
        </Button>
      )}
    </div>
  );
}
