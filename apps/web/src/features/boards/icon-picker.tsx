'use client';

import type { BoardIcon as BoardIconKey } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover';
import { BOARD_ICON_GROUPS, BoardIcon } from './board-icon';

const ORDER: readonly BoardIconKey[] = BOARD_ICON_GROUPS.flatMap(
  (group) => group.icons,
);
const COLUMNS = 8;
/** Arrow key → move in the grid (the first group has a single icon on its row); Home and End go to the ends. */
const MOVES: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: COLUMNS,
  ArrowUp: -COLUMNS,
};

/** Row and column of an icon: the default icon is alone on the first row. */
function cell(index: number): [number, number] {
  return index === 0
    ? [0, 0]
    : [Math.floor((index - 1) / COLUMNS) + 1, (index - 1) % COLUMNS];
}

function next(index: number, key: string): number {
  if (key === 'Home') return 0;
  if (key === 'End') return ORDER.length - 1;
  const step = MOVES[key];
  if (step === undefined) return index;
  if (Math.abs(step) === 1)
    return Math.min(ORDER.length - 1, Math.max(0, index + step));
  const [row, column] = cell(index);
  const target = row + Math.sign(step);
  if (target < 0) return index;
  if (target === 0) return 0;
  return Math.min(
    ORDER.length - 1,
    1 + (target - 1) * COLUMNS + (row === 0 ? 0 : column),
  );
}

/**
 * The board icon choice (design system IconPicker): a 36 px button showing
 * the icon, opening the 41 icons grouped by theme. Each icon's name shows
 * above it on hover and keyboard focus.
 */
export function IconPicker({
  value,
  onChange,
}: {
  value: BoardIconKey;
  onChange: (icon: BoardIconKey) => void;
}) {
  const t = useTranslations('BoardIcons');
  const tForm = useTranslations('BoardForm');
  const [open, setOpen] = useState(false);
  const options = useRef<(HTMLButtonElement | null)[]>([]);

  // Radio pattern: moving chooses, without closing (Enter, a click or Escape closes).
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = next(index, event.key);
    if (target === index) return;
    event.preventDefault();
    onChange(ORDER[target]);
    options.current[target]?.focus();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={tForm('iconButton', { icon: t(`names.${value}`) })}
          className="mb-0.5 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-edge-strong bg-card text-ink shadow-[0_2px_0_var(--edge)] hover:bg-column focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-expanded:outline-2 aria-expanded:outline-offset-1 aria-expanded:outline-brand"
        >
          <BoardIcon icon={value} className="size-[18px]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={tForm('iconPicker')}
        // 16 px from the screen edges, the dialog's margin on a phone: it stays
        // inside. No taller than the room left on screen: its icons scroll.
        collisionPadding={16}
        className="flex max-h-(--radix-popover-content-available-height) w-84 flex-col gap-0.5 overflow-y-auto p-2"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          options.current[ORDER.indexOf(value)]?.focus();
        }}
      >
        {BOARD_ICON_GROUPS.map(({ group, icons }) => (
          <div key={group} className="contents">
            <div
              id={`icon-group-${group}`}
              className="px-1.5 pt-1.5 pb-1 text-xs font-semibold text-ink-muted"
            >
              {t(`groups.${group}`)}
            </div>
            <div
              role="radiogroup"
              aria-labelledby={`icon-group-${group}`}
              className="grid grid-cols-[repeat(8,36px)] gap-1"
            >
              {icons.map((icon) => {
                const index = ORDER.indexOf(icon);
                // The tooltips of the first and last columns line up with
                // their icon's edge, so the scrolling panel doesn't cut them.
                return (
                  <button
                    key={icon}
                    ref={(element) => {
                      options.current[index] = element;
                    }}
                    type="button"
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- design system IconPicker: a button with role radio holds the drawing
                    role="radio"
                    aria-checked={icon === value}
                    aria-label={t(`names.${icon}`)}
                    tabIndex={icon === value ? 0 : -1}
                    onKeyDown={(event) => onKeyDown(event, index)}
                    onClick={() => {
                      onChange(icon);
                      setOpen(false);
                    }}
                    className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-column hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-checked:bg-[color-mix(in_srgb,var(--brand)_14%,var(--card))] aria-checked:text-brand-text aria-checked:shadow-[inset_0_0_0_1.5px_var(--brand)] after:pointer-events-none after:absolute after:bottom-[calc(100%+6px)] after:left-1/2 after:z-10 after:translate-x-[-50%] after:translate-y-0.5 nth-[8n+1]:after:left-0 nth-[8n+1]:after:translate-x-0 nth-[8n]:after:right-0 nth-[8n]:after:left-auto nth-[8n]:after:translate-x-0 after:rounded-sm after:bg-ink after:px-2 after:py-1 after:text-xs after:font-semibold after:whitespace-nowrap after:text-paper after:opacity-0 after:shadow-tip after:transition-[opacity,translate] after:delay-150 after:duration-120 after:content-[attr(aria-label)] hover:after:translate-y-0 hover:after:opacity-100 focus-visible:after:translate-y-0 focus-visible:after:opacity-100"
                  >
                    <BoardIcon icon={icon} className="size-[18px]" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
