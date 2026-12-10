'use client';

import type { Card, Priority } from '@kanbase/shared';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Badge } from '../../components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useUpdateCard } from '../board/queries';
import { selectClass } from './select-class';

const TONES = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
} as const satisfies Record<Priority, string>;

const NONE = 'NONE';
// Highest first, as in the board's filter.
const PRIORITIES: readonly Priority[] = ['HIGH', 'MEDIUM', 'LOW'];

/**
 * The card's priority (design system Menu, kb-select): optional. The menu
 * offers « Aucune », then Haute, Moyenne, Basse with their badge; choosing
 * saves it, the current one sends nothing.
 */
export function PrioritySelect({
  boardId,
  card,
}: {
  boardId: string;
  card: Card;
}) {
  const t = useTranslations('Card');
  const tb = useTranslations('Board');
  const update = useUpdateCard(boardId);
  const { fail, clear } = useFailureToast();
  const [sending, setSending] = useState(false);
  const labelId = useId();
  const valueId = useId();

  const choose = (priority: Priority | null) => {
    if (priority === card.priority) return;
    setSending(true);
    update
      .mutateAsync({ id: card.id, priority })
      .then(
        () => clear('cardPriority'),
        (reason: unknown) => {
          if (isTechnicalError(reason))
            fail('cardPriority', () => choose(priority));
        },
      )
      .finally(() => setSending(false));
  };

  return (
    <div>
      <span
        id={labelId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {t('priority')}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={sending}
            aria-labelledby={`${labelId} ${valueId}`}
            className={selectClass}
          >
            <span id={valueId} className="min-w-0 flex-1">
              {card.priority === null ? (
                <span className="text-ink-muted">{t('noPriority')}</span>
              ) : (
                <Badge tone={TONES[card.priority]}>
                  {tb(`priority${card.priority}`)}
                </Badge>
              )}
            </span>
            <ChevronDown
              aria-hidden
              strokeWidth={1.75}
              className="size-4 text-ink-muted"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width)">
          <DropdownMenuRadioGroup
            value={card.priority ?? NONE}
            onValueChange={(value) =>
              choose(value === NONE ? null : (value as Priority))
            }
          >
            <DropdownMenuRadioItem value={NONE}>
              {t('priorityNone')}
            </DropdownMenuRadioItem>
            <DropdownMenuSeparator />
            {PRIORITIES.map((priority) => (
              <DropdownMenuRadioItem key={priority} value={priority}>
                <Badge tone={TONES[priority]}>
                  {tb(`priority${priority}`)}
                </Badge>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
