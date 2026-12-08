'use client';

import {
  DEFAULT_BOARD_ICON,
  type BoardIcon,
  type Locale,
} from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { TextareaField } from '../../components/ui/textarea-field';
import { cn } from '../../lib/utils';
import { RequestAlert } from '../auth/form-errors';
import { IconPicker } from './icon-picker';
import { useCreateBoard } from './queries';
import {
  DESCRIPTION_MAX,
  validateBoard,
  type BoardErrors,
  type BoardFieldError,
} from './validation';

/** The « Nouveau tableau » dialog: icon, title, optional description. */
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
        onOpenAutoFocus={(event) => {
          // The title, not the icon button that comes first.
          const title =
            event.currentTarget instanceof HTMLElement
              ? event.currentTarget.querySelector<HTMLElement>(
                  '[data-initial-focus]',
                )
              : null;
          if (title) {
            event.preventDefault();
            title.focus();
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
  const titleId = useId();
  const titleErrorId = useId();
  const [icon, setIcon] = useState<BoardIcon>(DEFAULT_BOARD_ICON);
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
        icon,
        locale,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form noValidate onSubmit={submit}>
      <div className="mt-4 mb-2">
        <label
          htmlFor={titleId}
          className="mb-1.5 block text-xs font-semibold text-ink-muted"
        >
          {t('iconAndTitle')}
        </label>
        <div className="flex gap-2">
          <IconPicker value={icon} onChange={setIcon} />
          <div
            className={cn(
              'flex h-9 flex-1 items-center rounded-md border bg-card px-2.5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand',
              errors.title ? 'border-danger' : 'border-line-strong',
            )}
          >
            <input
              id={titleId}
              data-initial-focus
              aria-label={t('titleLabel')}
              aria-invalid={errors.title !== undefined || undefined}
              aria-describedby={errors.title ? titleErrorId : undefined}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent text-sm/5 text-ink outline-0"
            />
          </div>
        </div>
        {errors.title && (
          <p
            id={titleErrorId}
            className="m-0 mt-1.5 text-xs font-semibold text-danger"
          >
            {message(errors.title)}
          </p>
        )}
      </div>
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
