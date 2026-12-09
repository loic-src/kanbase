'use client';

import type { Board } from '@kanbase/shared';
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
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { RequestAlert } from '../auth/form-errors';
import { useDeleteBoard } from './queries';
import { useOpenings } from './use-openings';

/**
 * « Supprimer le tableau ? »: the board goes with its lists and cards. The
 * dialog waits for the API, then closes; a technical failure (network,
 * server) goes to a toast, and the dialog stays open.
 */
export function DeleteBoardDialog({
  board,
  open,
  onOpenChange,
  returnFocus,
  onDeleted,
}: {
  board: Board;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
  /** Once the API has deleted it (e.g. to leave the board's page). */
  onDeleted?: () => void;
}) {
  const t = useTranslations('DeleteBoard');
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
        <AlertDialogTitle>{t('title')}</AlertDialogTitle>
        <AlertDialogDescription>
          {t('text', { title: board.title })}
        </AlertDialogDescription>
        <DeleteBoardActions
          key={openings}
          board={board}
          onDone={() => {
            onDeleted?.();
            onOpenChange(false);
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteBoardActions({
  board,
  onDone,
}: {
  board: Board;
  onDone: () => void;
}) {
  const t = useTranslations('DeleteBoard');
  const remove = useDeleteBoard();
  // Set within the click, so a second click finds the button disabled.
  const [sending, setSending] = useState(false);
  const { fail, clear } = useFailureToast();

  // Its toast goes with the dialog.
  useEffect(() => () => clear('boardDelete'), [clear]);

  const send = () => {
    setSending(true);
    remove.mutateAsync(board.id).then(
      () => {
        clear('boardDelete');
        onDone();
      },
      (reason: unknown) => {
        setSending(false);
        if (isTechnicalError(reason)) fail('boardDelete', send);
      },
    );
  };

  const confirm = () => {
    if (!sending) send();
  };

  return (
    <>
      {remove.error && !isTechnicalError(remove.error) && (
        <div className="mb-4">
          <RequestAlert error={remove.error} />
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <AlertDialogCancel asChild>
          <Button>{t('cancel')}</Button>
        </AlertDialogCancel>
        <Button variant="danger-solid" busy={sending} onClick={confirm}>
          {t('confirm')}
        </Button>
      </div>
    </>
  );
}
