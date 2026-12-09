'use client';

import type { Card } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { InlineComposer } from './inline-composer';
import { useCreateCard } from './queries';

/** « Ajouter une carte » opened at the bottom of a list. */
export function CardComposer({
  boardId,
  listId,
  onClose,
  onAdded,
}: {
  boardId: string;
  listId: string;
  /** `refocus`: closed on purpose (Escape, ✕), not by leaving it. */
  onClose: (refocus: boolean) => void;
  /** Once the card shows on the board. */
  onAdded: (card: Card) => void;
}) {
  const t = useTranslations('Board');
  const create = useCreateCard(boardId);
  return (
    <InlineComposer
      label={t('cardTitle')}
      submitLabel={t('addCardSubmit')}
      maxLength={200}
      multiline
      failure="cardAdd"
      add={(title) =>
        create.mutateAsync({ listId, title }).then((card) => onAdded(card))
      }
      onClose={onClose}
    />
  );
}
