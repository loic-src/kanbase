'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { Button } from '../../components/ui/button';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useOpenings } from '../boards/use-openings';
import { useDeleteCard } from '../board/queries';

/**
 * « Supprimer la carte ? », from its modal. Waits for the API (a card
 * already gone counts as deleted): the board reloads without the card and
 * its modal closes, `onLeaving` having said it would. A failure goes to a
 * toast and the dialog stays open.
 */
export function DeleteCardDialog({
  boardId,
  card,
  open,
  onOpenChange,
  onLeaving,
}: {
  boardId: string;
  card: { id: string; title: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLeaving: () => () => void;
}) {
  const t = useTranslations('Card');
  const openings = useOpenings(open);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
        <AlertDialogDescription>
          {t('deleteText', { title: card.title })}
        </AlertDialogDescription>
        <DeleteCardActions
          key={openings}
          boardId={boardId}
          cardId={card.id}
          onLeaving={onLeaving}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteCardActions({
  boardId,
  cardId,
  onLeaving,
}: {
  boardId: string;
  cardId: string;
  onLeaving: () => () => void;
}) {
  const t = useTranslations('Card');
  const remove = useDeleteCard(boardId);
  const { fail, clear } = useFailureToast();
  // Set within the click, so a second click finds the button disabled.
  const [sending, setSending] = useState(false);

  // Its toast goes with the dialog.
  useEffect(() => () => clear('cardDelete'), [clear]);

  const send = () => {
    setSending(true);
    const stay = onLeaving();
    remove.mutateAsync(cardId).then(
      () => clear('cardDelete'),
      () => {
        stay();
        setSending(false);
        fail('cardDelete', send);
      },
    );
  };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <AlertDialogCancel asChild>
        <Button>{t('cancel')}</Button>
      </AlertDialogCancel>
      <Button
        variant="danger-solid"
        busy={sending}
        onClick={() => {
          if (!sending) send();
        }}
      >
        {t('deleteConfirm')}
      </Button>
    </div>
  );
}
