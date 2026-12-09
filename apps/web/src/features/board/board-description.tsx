'use client';

import type { Board } from '@kanbase/shared';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { RequestAlert } from '../auth/form-errors';
import { useUpdateBoard } from '../boards/queries';
import { DESCRIPTION_MAX } from '../boards/validation';

/**
 * A board's description on its page (design system kb-page-desc), edited
 * in place: a click turns it into a field; Enter or a click elsewhere saves
 * it, Escape drops the change. Emptied, it is erased (null). Without one, a
 * discreet « Ajouter une description ».
 */
export function BoardDescription({ board }: { board: Board }) {
  const t = useTranslations('Board');
  const update = useUpdateBoard();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  // A ref too: a blur right after Enter comes before the state updates.
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  const saved = board.description ?? '';
  const tooLong = draft.length > DESCRIPTION_MAX;

  useEffect(() => {
    if (editing) {
      const end = field.current?.value.length ?? 0;
      field.current?.focus();
      field.current?.setSelectionRange(end, end);
    } else if (refocus.current) {
      refocus.current = false;
      button.current?.focus();
    }
  }, [editing]);

  const open = () => {
    update.reset();
    setDraft(saved);
    setEditing(true);
  };

  const close = () => {
    refocus.current = true;
    setEditing(false);
  };

  const save = () => {
    if (sending.current || tooLong) return;
    const description = draft.trim();
    if (description === saved.trim()) {
      close();
      return;
    }
    sending.current = true;
    setBusy(true);
    update
      .mutateAsync({ id: board.id, description: description || null })
      .then(close)
      .catch(() => {})
      .finally(() => {
        sending.current = false;
        setBusy(false);
      });
  };

  if (!editing) {
    return board.description ? (
      <button
        ref={button}
        type="button"
        onClick={open}
        className="-ml-1.5 max-w-160 cursor-text self-start rounded-sm border-0 bg-transparent px-1.5 py-0.5 text-left text-sm/5 text-ink-muted wrap-anywhere hover:bg-column focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
      >
        {board.description}
      </button>
    ) : (
      <Button
        ref={button}
        variant="ghost"
        size="sm"
        onClick={open}
        className="-ml-2 self-start"
      >
        <Plus aria-hidden strokeWidth={1.75} />
        {t('addDescription')}
      </Button>
    );
  }

  return (
    // -11 px: the text stays where it was shown (border + padding).
    <div className="-ml-[11px] flex w-[calc(100%+11px)] max-w-[651px] flex-col gap-1">
      <textarea
        ref={field}
        aria-label={t('descriptionLabel')}
        aria-invalid={tooLong || undefined}
        aria-busy={busy || undefined}
        readOnly={busy}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            save();
          } else if (event.key === 'Escape' && !sending.current) {
            event.preventDefault();
            close();
          }
        }}
        className={cn(
          'block min-h-16 w-full resize-y rounded-md border bg-card px-2.5 py-2 text-sm/5 text-ink focus:outline-2 focus:outline-offset-1 focus:outline-brand',
          tooLong ? 'border-danger' : 'border-line-strong',
        )}
      />
      <span
        className={cn(
          'text-right text-xs/4 font-semibold tabular-nums',
          tooLong ? 'text-danger' : 'text-ink-muted',
        )}
      >
        {t('descriptionHint', { count: draft.length, max: DESCRIPTION_MAX })}
      </span>
      {update.error && <RequestAlert error={update.error} />}
    </div>
  );
}
