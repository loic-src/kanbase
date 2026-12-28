'use client';

import type { BoardDetail, Card } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Avatar, AvatarStack } from '../../components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { displayName, initials } from '../account/initials';
import { useMe } from '../auth/session';
import { useChangeCard } from '../board/queries';
import { isShared } from '../boards/board-list';
import { boardKey } from '../boards/queries';
import { findCard } from './find-card';
import { selectClass } from './select-class';

/**
 * The people a card is assigned to, among those on its board; nothing on a
 * board of one's own only. The menu stays open to check several; each is
 * saved, and shown at once (put back if it fails).
 */
export function AssigneeSelect({
  board,
  card,
}: {
  board: BoardDetail;
  card: Card;
}) {
  const t = useTranslations('Card');
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const change = useChangeCard(board.id);
  const { fail, clear } = useFailureToast();
  const labelId = useId();
  const valueId = useId();
  if (!isShared(board)) return null;

  const members = board.members ?? [];
  const assigned = members.filter(({ id }) => card.assigneeIds?.includes(id));

  const assign = (personId: string, on: boolean) => {
    // The board as it is now: Retry may come long after this render, and
    // the whole list is sent.
    const now = queryClient.getQueryData<BoardDetail>(boardKey(board.id));
    const ids = (now && findCard(now, card.id)?.card.assigneeIds) ?? [];
    const assigneeIds = (now?.members ?? [])
      .map(({ id }) => id)
      .filter((id) => (id === personId ? on : ids.includes(id)));
    change.mutateAsync({ id: card.id, assigneeIds }).then(
      () => clear('cardAssignees'),
      (reason: unknown) => {
        if (isTechnicalError(reason))
          fail('cardAssignees', () => assign(personId, on));
      },
    );
  };

  return (
    <div>
      <span
        id={labelId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {t('assignedTo')}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-labelledby={`${labelId} ${valueId}`}
            className={selectClass}
          >
            <span id={valueId} className="relative min-w-0 flex-1">
              {assigned.length === 0 ? (
                <span className="text-ink-muted">{t('nobody')}</span>
              ) : (
                <>
                  <span className="sr-only">
                    {assigned.map(displayName).join(', ')}
                  </span>
                  <AvatarStack
                    size="sm"
                    people={assigned.map((person) => ({
                      id: person.id,
                      initials: initials(person),
                    }))}
                  />
                </>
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
          {members
            .toSorted((a, b) => +(b.id === me?.id) - +(a.id === me?.id))
            .map((person) => (
              <DropdownMenuCheckboxItem
                key={person.id}
                checked={assigned.includes(person)}
                onCheckedChange={(on) => assign(person.id, on)}
                onSelect={(event) => event.preventDefault()}
              >
                <Avatar
                  personId={person.id}
                  initials={initials(person)}
                  size="sm"
                />
                <span className="truncate">
                  {person.id === me?.id ? t('me') : displayName(person)}
                </span>
              </DropdownMenuCheckboxItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
