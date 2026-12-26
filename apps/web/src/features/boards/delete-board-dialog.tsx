'use client';

import type { Board } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { ConfirmDialog } from './confirm-dialog';
import { useDeleteBoard } from './queries';

/** "Delete board?": the board goes with its lists and cards. */
export function DeleteBoardDialog({
  board,
  onDeleted,
  ...dialog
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
  const remove = useDeleteBoard();
  return (
    <ConfirmDialog
      {...dialog}
      title={t('title')}
      text={t('text', { title: board.title })}
      cancelLabel={t('cancel')}
      confirmLabel={t('confirm')}
      action={() => remove.mutateAsync(board.id)}
      failureId="boardDelete"
      onDone={onDeleted}
    />
  );
}
