'use client';

import { COLORS, type Color } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import { ColorSwatches } from '../../components/ui/color-swatches';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/text-field';
import { TextareaField } from '../../components/ui/textarea-field';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast, type FailureId } from '../../lib/use-failure-toast';
import { RequestAlert } from '../auth/form-errors';
import { useOpenings } from './use-openings';
import {
  DESCRIPTION_MAX,
  validateBoard,
  type BoardErrors,
  type BoardFieldError,
} from './validation';

/** What the form sends: trimmed title, trimmed description ('' when none), colour. */
export type BoardValues = { title: string; description: string; color: Color };

/**
 * The dialog around a board form: a fresh form each time it opens, kept
 * while it fades out; the focus goes back where `returnFocus` says.
 */
export function BoardDialog({
  title,
  open,
  onOpenChange,
  returnFocus,
  children,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null;
  /** The form, given a new key at each opening. */
  children: (key: number) => ReactNode;
}) {
  const openings = useOpenings(open);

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
        <DialogTitle>{title}</DialogTitle>
        {children(openings)}
      </DialogContent>
    </Dialog>
  );
}

/** Title, optional description and colour, checked as the API does, then Annuler and the submit button. */
export function BoardForm({
  initial,
  submitLabel,
  error,
  failure,
  onSubmit,
  note,
}: {
  initial: BoardValues;
  submitLabel: string;
  /** The request's error: a refusal shows above the buttons. */
  error: unknown;
  /** The toast for a technical failure (network, server). */
  failure: FailureId;
  /** Sends the values; the form stays busy until it settles, and again usable if it fails. */
  onSubmit: (values: BoardValues) => Promise<unknown>;
  /** Under the fields, above the buttons. */
  note?: ReactNode;
}) {
  const t = useTranslations('BoardForm');
  const colorName = useTranslations('Colors');
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  // The initial colour until one is chosen (it may change: see « Nouveau
  // tableau », which follows the boards as they load).
  const [chosen, setChosen] = useState<Color>();
  const color = chosen ?? initial.color;
  const [errors, setErrors] = useState<BoardErrors>({});
  // Its own state, not the mutation's: set within the click, so a second
  // click finds the button already disabled.
  const [sending, setSending] = useState(false);
  const { fail, clear } = useFailureToast();

  // Its toast goes with the dialog.
  useEffect(() => () => clear(failure), [clear, failure]);

  const message = (fieldError?: BoardFieldError) =>
    fieldError === undefined
      ? undefined
      : fieldError.key === 'titleRequired'
        ? t('titleRequired')
        : t('tooLong', fieldError.values);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const found = validateBoard({ title, description });
    setErrors(found);
    if (found.title || found.description) return;
    send({ title: title.trim(), description: description.trim(), color });
  };

  const send = (values: BoardValues) => {
    setSending(true);
    // On success the dialog closes: the form stays busy while it fades out.
    onSubmit(values).then(
      () => clear(failure),
      (reason: unknown) => {
        setSending(false);
        if (isTechnicalError(reason)) fail(failure, () => send(values));
        else clear(failure);
      },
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
        counter={`${description.trim().length} / ${DESCRIPTION_MAX}`}
      />
      <ColorSwatches
        className="mt-4 mb-4"
        label={t('color')}
        value={color}
        onChange={setChosen}
        names={
          Object.fromEntries(COLORS.map((c) => [c, colorName(c)])) as Record<
            Color,
            string
          >
        }
      />
      {note}
      {error && !isTechnicalError(error) ? (
        <div className="mt-4">
          <RequestAlert error={error} />
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <DialogClose asChild>
          <Button type="button">{t('cancel')}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" busy={sending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
