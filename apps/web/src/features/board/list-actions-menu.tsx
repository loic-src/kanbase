'use client';

import { ArrowLeft, ArrowRight, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';

/**
 * The « … » menu of a list: Renommer…, Déplacer vers la gauche / la droite
 * (greyed at the ends and while a move is on its way; the menu stays open
 * to move again), Supprimer la liste. Rename and delete get the menu
 * button, where the focus returns once their dialog closes.
 */
export function ListActionsMenu({
  title,
  first,
  last,
  moving,
  onRename,
  onMove,
  onDelete,
}: {
  title: string;
  first: boolean;
  last: boolean;
  moving: boolean;
  onRename: (opener: HTMLButtonElement) => void;
  onMove: (direction: -1 | 1) => void;
  /** Returns false when no dialog opens: the menu then gives the focus back. */
  onDelete: (opener: HTMLButtonElement) => boolean | void;
}) {
  const t = useTranslations('Board');
  const trigger = useRef<HTMLButtonElement>(null);
  // An action may open a dialog, which takes the focus: the menu must not
  // give it back to its button as it closes.
  const chose = useRef(false);
  const choose =
    (action: (opener: HTMLButtonElement) => boolean | void) => () => {
      if (trigger.current) chose.current = action(trigger.current) !== false;
    };
  const move = (direction: -1 | 1) => (event: Event) => {
    event.preventDefault();
    onMove(direction);
  };
  const icon = 'text-ink-muted';

  return (
    <DropdownMenu>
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
        onCloseAutoFocus={(event) => {
          if (chose.current) event.preventDefault();
          chose.current = false;
        }}
      >
        <DropdownMenuItem onSelect={choose(onRename)}>
          <span className="flex-1">{t('rename')}</span>
          <Pencil aria-hidden strokeWidth={1.75} className={icon} />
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
