'use client';

import type { Locale } from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import { DialogDescription } from '../../components/ui/dialog';
import { BoardDialog, BoardForm } from './board-form';
import { nextBoardColor } from './board-list';
import { useCreateBoard, useKnownBoards } from './queries';

/** The « Nouveau tableau » dialog: title, optional description, colour. */
export function CreateBoardDialog({
  open,
  onOpenChange,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations('BoardForm');
  return (
    <BoardDialog
      title={t('newTitle')}
      open={open}
      onOpenChange={onOpenChange}
      returnFocus={returnFocus}
    >
      {(key) => (
        <CreateBoardForm key={key} onDone={() => onOpenChange(false)} />
      )}
    </BoardDialog>
  );
}

function CreateBoardForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations('BoardForm');
  const locale = useLocale() as Locale;
  const create = useCreateBoard();
  // Follows the boards as they arrive, until a colour is chosen.
  const color = nextBoardColor(useKnownBoards());
  return (
    <BoardForm
      initial={{ title: '', description: '', color }}
      submitLabel={t('create')}
      failure="boardCreate"
      error={create.error}
      note={
        <DialogDescription className="mt-2 mb-0">
          {t('startsWith')}
        </DialogDescription>
      }
      onSubmit={({ title, description, color }) =>
        create
          .mutateAsync({
            title,
            ...(description && { description }),
            locale,
            color,
          })
          .then(onDone)
      }
    />
  );
}
