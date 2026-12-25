'use client';

import type { Card } from '@kanbase/shared';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useUpdateCard } from '../board/queries';

export const TITLE_MAX = 200;

/**
 * The card's title, edited in place (design system kb-title-input): one
 * line that grows. Enter or leaving the field saves it; Escape puts the
 * title back (the modal stays: `data-own-escape` tells it). An empty or
 * unchanged title sends nothing.
 */
export function CardTitleField({
  boardId,
  card,
  id,
}: {
  boardId: string;
  card: Card;
  id?: string;
}) {
  const t = useTranslations('Card');
  const update = useUpdateCard(boardId);
  const { fail, clear } = useFailureToast();
  // What is typed, until it is saved (null: the card's title).
  const [draft, setDraft] = useState<string | null>(null);
  // The title as the typing began: what "unchanged" means, even if someone
  // else changes it meanwhile.
  const start = useRef(card.title);
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const value = draft ?? card.title;

  // One line that grows with the title.
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  const save = (typed: string) => {
    const title = typed.trim();
    if (!title || title === start.current) {
      setDraft(null);
      return;
    }
    setSending(true);
    update
      .mutateAsync({ id: card.id, title })
      .then(
        () => {
          clear('cardTitle');
          setDraft(null);
        },
        (reason: unknown) => {
          if (isTechnicalError(reason)) fail('cardTitle', () => save(typed));
          else setDraft(null);
        },
      )
      .finally(() => setSending(false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      setDraft(null);
    }
  };

  return (
    <textarea
      ref={field}
      id={id}
      rows={1}
      aria-label={t('titleLabel')}
      maxLength={TITLE_MAX}
      readOnly={sending}
      value={value}
      data-own-escape={draft !== null && draft !== card.title ? '' : undefined}
      onChange={(event) => {
        if (draft === null) start.current = card.title;
        setDraft(event.target.value.replace(/\n/g, ' '));
      }}
      onKeyDown={onKeyDown}
      onBlur={() => {
        if (draft !== null && !sending) save(draft);
      }}
      className="m-0 block w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 py-0.5 text-[22px]/[30px] font-bold tracking-[-0.01em] text-ink hover:bg-column focus:border-line-strong focus:bg-card focus:outline-2 focus:outline-offset-1 focus:outline-brand"
    />
  );
}
