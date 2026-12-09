'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { DialogClose } from '../../components/ui/dialog';
import { TextField } from '../../components/ui/text-field';
import { useFailureToast } from '../../lib/use-failure-toast';
import { BoardDialog } from '../boards/board-form';
import { useUpdateList } from './queries';

export const LIST_TITLE_MAX = 100;

/** « Renommer la liste »: its name, filled in and selected. */
export function RenameListDialog({
  boardId,
  list,
  open,
  onOpenChange,
  returnFocus,
}: {
  boardId: string;
  list: { id: string; title: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations('Board');
  return (
    <BoardDialog
      title={t('renameTitle')}
      open={open}
      onOpenChange={onOpenChange}
      returnFocus={returnFocus}
    >
      {(key) => (
        <RenameListForm
          key={key}
          boardId={boardId}
          list={list}
          onDone={() => onOpenChange(false)}
        />
      )}
    </BoardDialog>
  );
}

function RenameListForm({
  boardId,
  list,
  onDone,
}: {
  boardId: string;
  list: { id: string; title: string };
  onDone: () => void;
}) {
  const t = useTranslations('Board');
  const update = useUpdateList(boardId);
  const { fail, clear } = useFailureToast();
  const [name, setName] = useState(list.title);
  const [error, setError] = useState<string>();
  // Set within the click, so a second click finds it already sending.
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Selected once, as it opens: typing over it replaces the old name.
  useEffect(() => input.current?.select(), []);
  // Its toast goes with the dialog.
  useEffect(() => () => clear('listRename'), [clear]);

  const send = (title: string) => {
    setSending(true);
    update.mutateAsync({ id: list.id, title }).then(
      () => {
        clear('listRename');
        onDone();
      },
      () => {
        setSending(false);
        fail('listRename', () => send(title));
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const title = name.trim();
    if (title === list.title) return onDone();
    if (!title) return setError(t('nameRequired'));
    if (title.length > LIST_TITLE_MAX) return setError(t('nameTooLong'));
    setError(undefined);
    send(title);
  };

  return (
    <form noValidate onSubmit={submit}>
      <TextField
        ref={input}
        className="mt-4 mb-5"
        label={t('name')}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={error}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose asChild>
          <Button type="button">{t('cancel')}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" busy={sending}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
