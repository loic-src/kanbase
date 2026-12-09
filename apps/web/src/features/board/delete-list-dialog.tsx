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
import { useDeleteList } from './queries';

/** A list as the loaded board has it: its cards, archived ones included. */
export interface DeletedList {
  id: string;
  title: string;
  cards: readonly { archived: boolean }[];
}

/**
 * « Supprimer la liste « … » ? », for a list that has cards: it says how
 * many go with it, archived ones included. Waits for the API, then closes;
 * a failure goes to a toast and the dialog stays open.
 */
export function DeleteListDialog({
  boardId,
  list,
  open,
  onOpenChange,
  returnFocus,
}: {
  boardId: string;
  list: DeletedList;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations('Board');
  const openings = useOpenings(open);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          const target = returnFocus?.();
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AlertDialogTitle>
          {t('deleteListTitle', { title: list.title })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {t('deleteListText', {
            count: list.cards.length,
            archived: list.cards.filter((card) => card.archived).length,
          })}
        </AlertDialogDescription>
        <DeleteListActions
          key={openings}
          boardId={boardId}
          listId={list.id}
          onDone={() => onOpenChange(false)}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteListActions({
  boardId,
  listId,
  onDone,
}: {
  boardId: string;
  listId: string;
  onDone: () => void;
}) {
  const t = useTranslations('Board');
  const remove = useDeleteList(boardId);
  const { fail, clear } = useFailureToast();
  // Set within the click, so a second click finds the button disabled.
  const [sending, setSending] = useState(false);

  // Its toast goes with the dialog.
  useEffect(() => () => clear('listDelete'), [clear]);

  const send = () => {
    setSending(true);
    remove.mutateAsync(listId).then(
      () => {
        clear('listDelete');
        onDone();
      },
      () => {
        setSending(false);
        fail('listDelete', send);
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
        {t('deleteList')}
      </Button>
    </div>
  );
}
