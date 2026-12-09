'use client';

import type { Board } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { BoardDialog, BoardForm } from './board-form';
import { useUpdateBoard } from './queries';

/** « Modifier le tableau »: its title and description. */
export function EditBoardDialog({
  board,
  open,
  onOpenChange,
  returnFocus,
}: {
  board: Board;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations('BoardForm');
  return (
    <BoardDialog
      title={t('editTitle')}
      open={open}
      onOpenChange={onOpenChange}
      returnFocus={returnFocus}
    >
      {(key) => (
        <EditBoardForm
          key={key}
          board={board}
          onDone={() => onOpenChange(false)}
        />
      )}
    </BoardDialog>
  );
}

function EditBoardForm({
  board,
  onDone,
}: {
  board: Board;
  onDone: () => void;
}) {
  const t = useTranslations('BoardForm');
  const update = useUpdateBoard();
  return (
    <BoardForm
      initial={{
        title: board.title,
        description: board.description ?? '',
        color: board.color,
      }}
      submitLabel={t('save')}
      failure="boardEdit"
      error={update.error}
      onSubmit={({ title, description, color }) =>
        update
          .mutateAsync({
            id: board.id,
            title,
            description: description || null,
            color,
          })
          .then(onDone)
      }
    />
  );
}
