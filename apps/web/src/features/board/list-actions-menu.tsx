'use client';

import { COLORS, type Color } from '@kanbase/shared';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { colorHue } from '../../lib/colors';
import { motion } from './drag-motion';

type Step = 'main' | 'color' | 'status';

/** The list's slab in one color of the palette. */
function Slab({ color }: { color: Color }) {
  return (
    <span
      aria-hidden
      className="list-slab"
      style={
        { '--list-color': `var(--list-${colorHue(color)})` } as CSSProperties
      }
    />
  );
}

/**
 * The "…" menu of a list: Rename…, Color (a step of its own that
 * replaces the menu, the 8 colors of the palette), Status (another step:
 * whether its cards are finished), Move left / right (grayed at the ends
 * and while a move is on its way; the menu stays open to move again),
 * Delete list. Rename and delete get the menu button, where the focus
 * returns once their dialog closes.
 */
export function ListActionsMenu({
  title,
  color,
  done,
  first,
  last,
  moving,
  onRename,
  onColor,
  onDone,
  index,
  onMove,
  onDelete,
}: {
  title: string;
  color: Color;
  done: boolean;
  first: boolean;
  last: boolean;
  moving: boolean;
  onRename: (opener: HTMLButtonElement) => void;
  onColor: (color: Color) => void;
  onDone: (done: boolean) => void;
  /** The list's place on the board: the menu follows it as it moves. */
  index: number;
  onMove: (direction: -1 | 1) => void;
  /** Returns false when no dialog opens: the menu then gives the focus back. */
  onDelete: (opener: HTMLButtonElement) => boolean | void;
}) {
  const t = useTranslations('Board');
  const colorName = useTranslations('Colors');
  const [step, setStep] = useState<Step>('main');
  // Keyboard focus follows the step: the current choice, then back on the
  // line that opened it.
  const colorLine = useRef<HTMLDivElement>(null);
  const statusLine = useRef<HTMLDivElement>(null);
  const currentChoice = useRef<HTMLDivElement>(null);
  const stepped = useRef<Step>(null);
  const go = (next: Step) => (event: Event) => {
    event.preventDefault();
    stepped.current = step;
    setStep(next);
  };
  useEffect(() => {
    if (!stepped.current) return;
    const line = stepped.current === 'status' ? statusLine : colorLine;
    stepped.current = null;
    (step === 'main' ? line : currentChoice).current?.focus();
  }, [step]);
  const trigger = useRef<HTMLButtonElement>(null);
  // An action may open a dialog, which takes the focus: the menu must not
  // give it back to its button as it closes.
  const chose = useRef(false);
  const choose =
    (action: (opener: HTMLButtonElement) => boolean | void) => () => {
      if (trigger.current) chose.current = action(trigger.current) !== false;
    };
  // A move from the menu keeps the list in sight (the board scrolls on a
  // phone), the menu following its button.
  const following = useRef(false);
  const move = (direction: -1 | 1) => (event: Event) => {
    event.preventDefault();
    following.current = true;
    onMove(direction);
  };
  useLayoutEffect(() => {
    if (!following.current) return;
    following.current = false;
    trigger.current?.closest('section')?.scrollIntoView?.({
      block: 'nearest',
      inline: 'nearest',
      behavior: motion() ? 'smooth' : 'auto',
    });
  }, [index]);
  const icon = 'text-ink-muted';
  const statusName = (done: boolean) =>
    t(done ? 'statusDone' : 'statusNotDone');

  return (
    <DropdownMenu onOpenChange={(open) => open || setStep('main')}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="sm"
          icon
          aria-label={t('listActions', { title })}
        >
          <Ellipsis aria-hidden strokeWidth={1.75} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        updatePositionStrategy="always"
        onCloseAutoFocus={(event) => {
          if (chose.current) event.preventDefault();
          chose.current = false;
        }}
      >
        {step === 'main' ? (
          <>
            <DropdownMenuItem onSelect={choose(onRename)}>
              <span className="flex-1">{t('rename')}</span>
              <Pencil aria-hidden strokeWidth={1.75} className={icon} />
            </DropdownMenuItem>
            <DropdownMenuItem ref={colorLine} onSelect={go('color')}>
              <span className="flex-1">{t('color')}</span>
              <span className="flex items-center gap-2 text-ink-muted">
                <Slab color={color} />
                {colorName(color)}
              </span>
              <ChevronRight aria-hidden strokeWidth={1.75} className={icon} />
            </DropdownMenuItem>
            <DropdownMenuItem ref={statusLine} onSelect={go('status')}>
              <span className="flex-1">{t('status')}</span>
              <span className="text-ink-muted">{statusName(done)}</span>
              <ChevronRight aria-hidden strokeWidth={1.75} className={icon} />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={first || moving} onSelect={move(-1)}>
              <span className="flex-1">{t('moveLeft')}</span>
              <ArrowLeft aria-hidden strokeWidth={1.75} className={icon} />
            </DropdownMenuItem>
            <DropdownMenuItem disabled={last || moving} onSelect={move(1)}>
              <span className="flex-1">{t('moveRight')}</span>
              <ArrowRight aria-hidden strokeWidth={1.75} className={icon} />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger" onSelect={choose(onDelete)}>
              <span className="flex-1">{t('deleteList')}</span>
              <Trash2 aria-hidden strokeWidth={1.75} />
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={go('main')} className="font-semibold">
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              <span className="sr-only">{t('stepBack')}</span>
              <span aria-hidden>{t(step)}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="mt-0" />
            {step === 'color' ? (
              <DropdownMenuRadioGroup value={color}>
                {COLORS.map((option) => (
                  <DropdownMenuRadioItem
                    key={option}
                    value={option}
                    ref={option === color ? currentChoice : undefined}
                    // Stays open, back on the main step.
                    onSelect={(event) => {
                      onColor(option);
                      go('main')(event);
                    }}
                  >
                    <Slab color={option} />
                    {colorName(option)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            ) : (
              <DropdownMenuRadioGroup value={String(done)}>
                {[false, true].map((option) => (
                  <DropdownMenuRadioItem
                    key={String(option)}
                    value={String(option)}
                    ref={option === done ? currentChoice : undefined}
                    onSelect={(event) => {
                      onDone(option);
                      go('main')(event);
                    }}
                  >
                    {statusName(option)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
