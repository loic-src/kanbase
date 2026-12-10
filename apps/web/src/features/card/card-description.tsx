'use client';

import type { Card } from '@kanbase/shared';
import { AlignLeft, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../components/ui/button';
import { Markdown } from '../../components/ui/markdown';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useUpdateCard } from '../board/queries';
import { CardSection } from './card-section';

export const DESCRIPTION_MAX = 10000;

/**
 * The card's description (design system Description), in Markdown: shown
 * rendered, with Edit; without one, « Ajouter une description… ». Editing
 * is in the Markdown source (the visual « Texte » mode comes later): Save
 * or Ctrl + Enter sends it (trimmed; emptied: null; unchanged: nothing),
 * Cancel or Escape puts it back without closing the modal.
 */
export function CardDescription({
  boardId,
  card,
}: {
  boardId: string;
  card: Card;
}) {
  const t = useTranslations('Card');
  const update = useUpdateCard(boardId);
  const { fail, clear } = useFailureToast();
  const titleId = useId();
  // The text being edited (null: not editing).
  const [draft, setDraft] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Where the focus goes next: into the editor, or back to what opened it.
  // A new object per request, so asking twice for the same place still runs.
  const [focus, setFocus] = useState<{ to: 'editor' | 'opener' } | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focus?.to === 'editor') editor.current?.focus();
    if (focus?.to === 'opener') opener.current?.focus();
  }, [focus]);

  const open = () => {
    setDraft(card.description ?? '');
    setFocus({ to: 'editor' });
  };
  const close = () => {
    setDraft(null);
    setFocus({ to: 'opener' });
  };

  const save = (typed: string) => {
    const description = typed.trim() || null;
    if (description === card.description) {
      clear('cardDescription');
      close();
      return;
    }
    setSending(true);
    update
      .mutateAsync({ id: card.id, description })
      .then(
        () => {
          clear('cardDescription');
          close();
        },
        (reason: unknown) => {
          if (isTechnicalError(reason))
            fail('cardDescription', () => save(typed));
        },
      )
      .finally(() => setSending(false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!sending && draft !== null) save(draft);
    } else if (event.key === 'Escape' && !sending) {
      close();
    }
  };

  const editing = draft !== null;

  return (
    <CardSection
      icon={AlignLeft}
      title={t('description')}
      titleId={titleId}
      aside={
        !editing &&
        card.description !== null && (
          <Button ref={opener} variant="ghost" size="sm" onClick={open}>
            <Pencil aria-hidden strokeWidth={1.75} />
            {t('edit')}
          </Button>
        )
      }
    >
      {editing ? (
        <>
          <div className="flex flex-col rounded-md border border-line-strong bg-card focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand">
            <div className="flex min-h-11 items-center border-b border-line px-2.5 py-1">
              <span className="font-mono text-xs/4 text-ink-muted">
                {t('descriptionHint')}
              </span>
            </div>
            <textarea
              ref={editor}
              aria-labelledby={titleId}
              maxLength={DESCRIPTION_MAX}
              readOnly={sending}
              value={draft}
              // Escape here cancels the editing, not the modal.
              data-own-escape=""
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              className="m-0 block min-h-45 w-full resize-y rounded-b-md border-0 bg-transparent px-3.5 py-3 font-mono text-[13px]/[22px] whitespace-pre-wrap text-ink outline-hidden"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              busy={sending}
              onClick={() => save(draft)}
            >
              {t('save')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={sending}
              onClick={close}
            >
              {t('cancel')}
            </Button>
            <span className="ml-auto text-xs text-ink-muted">
              {t('descriptionKeys')}
            </span>
          </div>
        </>
      ) : card.description === null ? (
        <button
          ref={opener}
          type="button"
          onClick={open}
          className="block min-h-16 w-full cursor-pointer rounded-md border-0 bg-column px-3 py-2.5 text-left text-sm/[22px] text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {t('addDescription')}
        </button>
      ) : (
        <Markdown source={card.description} />
      )}
    </CardSection>
  );
}
