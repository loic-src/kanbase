'use client';

import type { Card } from '@kanbase/shared';
import { AlignLeft, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Markdown } from '../../components/ui/markdown';
import { EditorFrame } from '../../components/ui/rich-text/editor-frame';
import { normalizeMarkdown } from '../../components/ui/rich-text/extensions';
import { isRichTextSafe } from '../../components/ui/rich-text/markdown-support';
import {
  RichTextEditor,
  type RichTextHandle,
} from '../../components/ui/rich-text/rich-text-editor';
import { Segmented } from '../../components/ui/segmented';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useUpdateCard } from '../board/queries';
import { CardSection } from './card-section';
import {
  useDescriptionMode,
  type DescriptionMode,
} from './use-description-mode';

export const DESCRIPTION_MAX = 10000;

/** What is being edited: the mode, and the Markdown it started from. */
type Draft = { mode: DescriptionMode; source: string };

/**
 * The card's description (design system Description), in Markdown: shown
 * rendered, with Edit; without one, « Ajouter une description… ». Edited
 * in the Texte mode (rich text) or the Markdown mode (the source), the
 * last one chosen kept in the browser; what the Texte mode would lose
 * opens in Markdown. Save or Ctrl + Enter sends it (trimmed; emptied:
 * null; unchanged: nothing), Cancel or Escape puts it back without closing
 * the modal.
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
  const [preferred, setPreferred] = useDescriptionMode();
  // null: not editing. In Markdown mode, `source` follows the typing; in
  // Texte mode it is what the editor started from.
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const [tooLong, setTooLong] = useState<number | null>(null);
  // Where the focus goes next: into the editor, or back to what opened it.
  // A new object per request, so asking twice for the same place still runs.
  const [focus, setFocus] = useState<{ to: 'editor' | 'opener' } | null>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const richText = useRef<RichTextHandle | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focus?.to === 'editor') {
      source.current?.focus();
      // The rich text editor may not be ready yet: onReady focuses it then.
      richText.current?.focus();
    }
    if (focus?.to === 'opener') opener.current?.focus();
  }, [focus]);

  const textAvailable = useMemo(
    () => draft !== null && isRichTextSafe(draft.source),
    // In Texte mode the source is not typed: checked once, when it starts.
    [draft],
  );

  const open = () => {
    const start = card.description ?? '';
    richText.current = null;
    setDraft({
      mode: preferred === 'text' && isRichTextSafe(start) ? 'text' : 'markdown',
      source: start,
    });
    setTooLong(null);
    setFocus({ to: 'editor' });
  };
  const close = () => {
    setDraft(null);
    setTooLong(null);
    setFocus({ to: 'opener' });
  };

  const typed = (): string =>
    draft?.mode === 'text'
      ? (richText.current?.getMarkdown() ?? draft.source)
      : (draft?.source ?? '');

  const switchMode = (mode: DescriptionMode) => {
    if (!draft || mode === draft.mode) return;
    const markdown = typed();
    richText.current = null;
    setDraft({ mode, source: markdown });
    setPreferred(mode);
    setFocus({ to: 'editor' });
  };

  const unchanged = (description: string | null, mode: DescriptionMode) =>
    description === card.description ||
    // The Texte mode writes Markdown its own way (`*` lists become `-`…).
    (mode === 'text' &&
      (description ?? '') === normalizeMarkdown(card.description ?? '').trim());

  const save = (text: string, mode: DescriptionMode) => {
    const description = text.trim() || null;
    if (unchanged(description, mode)) {
      clear('cardDescription');
      close();
      return;
    }
    // The Markdown mode's field stops at the limit; the Texte mode cannot.
    if (description !== null && description.length > DESCRIPTION_MAX) {
      setTooLong(description.length);
      return;
    }
    setTooLong(null);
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
            fail('cardDescription', () => save(text, mode));
        },
      )
      .finally(() => setSending(false));
  };

  /** Ctrl/Cmd + Enter saves, Escape cancels; true when handled. */
  const onKey = (event: KeyboardEvent | ReactKeyboardEvent): boolean => {
    if (!draft) return false;
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!sending) save(typed(), draft.mode);
      return true;
    }
    if (event.key === 'Escape' && !sending) {
      close();
      return true;
    }
    return false;
  };

  const modeSwitch = draft && (
    <Segmented
      label={t('descriptionMode')}
      value={draft.mode}
      onValueChange={switchMode}
      options={[
        {
          value: 'text',
          label: t('descriptionText'),
          disabled: sending || !textAvailable,
        },
        {
          value: 'markdown',
          label: t('descriptionMarkdown'),
          disabled: sending,
        },
      ]}
    />
  );

  return (
    <CardSection
      icon={AlignLeft}
      title={t('description')}
      titleId={titleId}
      aside={
        !draft &&
        card.description !== null && (
          <Button ref={opener} variant="ghost" size="sm" onClick={open}>
            <Pencil aria-hidden strokeWidth={1.75} />
            {t('edit')}
          </Button>
        )
      }
    >
      {draft ? (
        <>
          {draft.mode === 'text' ? (
            <RichTextEditor
              initialMarkdown={draft.source}
              labelledBy={titleId}
              readOnly={sending}
              onReady={(handle) => {
                richText.current = handle;
                handle.focus();
              }}
              onKeyDown={onKey}
              toolbarEnd={modeSwitch}
            />
          ) : (
            <EditorFrame
              end={modeSwitch}
              bar={
                <span className="font-mono text-xs/4 text-ink-muted">
                  {t('descriptionHint')}
                </span>
              }
            >
              <textarea
                ref={source}
                aria-labelledby={titleId}
                maxLength={DESCRIPTION_MAX}
                readOnly={sending}
                value={draft.source}
                // Escape here cancels the editing, not the modal.
                data-own-escape=""
                onChange={(event) =>
                  setDraft({ mode: 'markdown', source: event.target.value })
                }
                onKeyDown={onKey}
                className="m-0 block min-h-45 w-full resize-y rounded-b-md border-0 bg-transparent px-3.5 py-3 font-mono text-[13px]/[22px] whitespace-pre-wrap text-ink outline-hidden"
              />
            </EditorFrame>
          )}
          {draft.mode === 'markdown' && !textAvailable && (
            <p className="m-0 text-xs text-ink-muted">
              {t('descriptionTextUnavailable')}
            </p>
          )}
          {tooLong !== null && (
            <Alert>{t('descriptionTooLong', { count: tooLong })}</Alert>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              busy={sending}
              onClick={() => save(typed(), draft.mode)}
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
