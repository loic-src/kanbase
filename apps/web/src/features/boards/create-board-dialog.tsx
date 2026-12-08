'use client';

import type { Locale } from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/text-field';
import { TextareaField } from '../../components/ui/textarea-field';
import { RequestAlert } from '../auth/form-errors';
import { useCreateBoard } from './queries';
import {
  DESCRIPTION_MAX,
  validateBoard,
  type BoardErrors,
  type BoardFieldError,
} from './validation';

/** The « Nouveau tableau » dialog: title, optional description. */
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
  // A fresh form each time the dialog opens, kept while it fades out.
  const [openings, setOpenings] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenings((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          const target = returnFocus?.();
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <DialogTitle>{t('newTitle')}</DialogTitle>
        <CreateBoardForm key={openings} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CreateBoardForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations('BoardForm');
  const locale = useLocale() as Locale;
  const create = useCreateBoard();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<BoardErrors>({});

  const message = (error?: BoardFieldError) =>
    error === undefined
      ? undefined
      : error.key === 'titleRequired'
        ? t('titleRequired')
        : t('tooLong', error.values);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) return;
    const found = validateBoard({ title, description });
    setErrors(found);
    if (found.title || found.description) return;
    const trimmed = description.trim();
    create.mutate(
      {
        title: title.trim(),
        ...(trimmed && { description: trimmed }),
        locale,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form noValidate onSubmit={submit}>
      <TextField
        className="mt-4 mb-2"
        label={t('titleLabel')}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        error={message(errors.title)}
      />
      <TextareaField
        className="mt-4 mb-2"
        label={
          <>
            {t('description')}{' '}
            <span className="font-normal">{t('optional')}</span>
          </>
        }
        placeholder={t('descriptionPlaceholder')}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        error={message(errors.description)}
        counter={`${description.length} / ${DESCRIPTION_MAX}`}
      />
      <DialogDescription className="mt-2">{t('startsWith')}</DialogDescription>
      {create.error && (
        <div className="mb-4">
          <RequestAlert error={create.error} />
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose asChild>
          <Button type="button">{t('cancel')}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" busy={create.isPending}>
          {t('create')}
        </Button>
      </div>
    </form>
  );
}
