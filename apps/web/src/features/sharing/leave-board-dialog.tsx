'use client';

import type { Board } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '../boards/confirm-dialog';
import { useLeaveBoard } from './queries';

/** "Leave the board?", for someone else's board. */
export function LeaveBoardDialog({
  board,
  userId,
  onLeft,
  ...dialog
}: {
  board: Pick<Board, 'id' | 'title'>;
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
  /** Once left (e.g. to leave the board's page). */
  onLeft?: () => void;
}) {
  const t = useTranslations('LeaveBoard');
  const leave = useLeaveBoard();
  return (
    <ConfirmDialog
      {...dialog}
      title={t('title')}
      text={t('text', { title: board.title })}
      cancelLabel={t('cancel')}
      confirmLabel={t('confirm')}
      action={() => leave.mutateAsync({ boardId: board.id, userId })}
      failureId="boardLeave"
      onDone={onLeft}
    />
  );
}
