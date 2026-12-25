'use client';

import type { Board, UpdateBoardRequest } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BoardDialog, BoardForm } from './board-form';
import { useUpdateBoard } from './queries';

/** "Edit board": its title and description. */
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
  // The board as it was when the dialog opened: only what is changed here is
  // sent, or saving would undo what someone else has changed meanwhile.
  const [opened] = useState(board);
  return (
    <BoardForm
      initial={{
        title: opened.title,
        description: opened.description ?? '',
        color: opened.color,
      }}
      submitLabel={t('save')}
      failure="boardEdit"
      error={update.error}
      onSubmit={async (values) => {
        const { title, color } = values;
        const description = values.description || null;
        const changes: UpdateBoardRequest = {
          ...(title !== opened.title && { title }),
          ...(description !== opened.description && { description }),
          ...(color !== opened.color && { color }),
        };
        if (Object.keys(changes).length > 0)
          await update.mutateAsync({ id: board.id, ...changes });
        onDone();
      }}
    />
  );
}
