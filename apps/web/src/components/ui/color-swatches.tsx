'use client';

import { COLORS, type Color } from '@kanbase/shared';
import { Check } from 'lucide-react';
import { useId, type CSSProperties, type KeyboardEvent } from 'react';
import { colorHue } from '../../lib/colors';
import { cn } from '../../lib/utils';

const STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * The palette's 8 colours as swatches (design system ColorPicker): radio
 * buttons sharing one name, so one tab stop on the chosen colour; the
 * arrows move the choice, round the ends.
 */
export function ColorSwatches({
  label,
  value,
  onChange,
  names,
  className,
}: {
  label: string;
  value: Color;
  onChange: (color: Color) => void;
  /** Each colour's name, its radio button's accessible name. */
  names: Record<Color, string>;
  className?: string;
}) {
  const name = useId();

  // Browsers move along a radio group themselves, but stop at the ends.
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = STEP[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const count = COLORS.length;
    const next = COLORS[(COLORS.indexOf(value) + step + count) % count];
    onChange(next);
    const group = event.currentTarget.closest('fieldset');
    group?.querySelector<HTMLInputElement>(`input[value="${next}"]`)?.focus();
  };

  return (
    <fieldset className={cn('m-0 min-w-0 border-0 p-0', className)}>
      <legend className="mb-1.5 p-0 text-xs font-semibold text-ink-muted">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {COLORS.map((color) => (
          <label
            key={color}
            className="group relative inline-flex"
            style={
              {
                '--swatch-color': `var(--board-${colorHue(color)})`,
              } as CSSProperties
            }
          >
            <input
              type="radio"
              name={name}
              value={color}
              checked={color === value}
              aria-label={names[color]}
              // Transparent, over its swatch: it takes the click itself.
              className="peer absolute inset-0 z-1 m-0 cursor-pointer opacity-0"
              onChange={() => onChange(color)}
              onKeyDown={onKeyDown}
            />
            <span
              aria-hidden
              className="color-swatch inline-flex size-8 items-center justify-center rounded-md text-primary-foreground transition-transform duration-120 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand group-hover:-translate-y-px motion-reduce:transition-none"
            >
              <Check strokeWidth={2.25} className="size-4" />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
