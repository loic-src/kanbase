'use client';

import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Button, type ButtonProps } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';

/**
 * The « … » menu of a board (its tile, later its page): Modifier…, Supprimer.
 * Each action gets the menu button, where the focus returns once its dialog
 * closes.
 */
export function BoardActionsMenu({
  title,
  onEdit,
  onDelete,
  className,
  size = 'sm',
}: {
  title: string;
  onEdit: (opener: HTMLButtonElement) => void;
  onDelete: (opener: HTMLButtonElement) => void;
  className?: string;
  size?: ButtonProps['size'];
}) {
  const t = useTranslations('Boards');
  const trigger = useRef<HTMLButtonElement>(null);
  // An action opens a dialog, which takes the focus: the menu must not
  // give it back to its button as it closes.
  const chose = useRef(false);
  const choose = (action: (opener: HTMLButtonElement) => void) => () => {
    chose.current = true;
    if (trigger.current) action(trigger.current);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size={size}
          icon
          className={className}
          aria-label={t('actions', { title })}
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
        <DropdownMenuItem onSelect={choose(onEdit)}>
          <span className="flex-1">{t('edit')}</span>
          <Pencil aria-hidden strokeWidth={1.75} className="text-ink-muted" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="danger" onSelect={choose(onDelete)}>
          <span className="flex-1">{t('delete')}</span>
          <Trash2 aria-hidden strokeWidth={1.75} />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
