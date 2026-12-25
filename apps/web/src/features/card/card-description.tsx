'use client';

import {
  DESCRIPTION_MAX,
  richTextLength,
  type Card,
  type RichTextDoc,
} from '@kanbase/shared';
import { AlignLeft, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { EditorFrame } from '../../components/ui/rich-text/editor-frame';
import { RichText } from '../../components/ui/rich-text/rich-text';
import type { RichTextHandle } from '../../components/ui/rich-text/rich-text-editor';
import { isTechnicalError } from '../../lib/api-errors';
import { focusStayed } from '../../lib/focus';
import { useFailureToast } from '../../lib/use-failure-toast';
import { RequestAlert } from '../auth/form-errors';
import { useUpdateCard } from '../board/queries';
import { CardSection } from './card-section';

// The editor (Tiptap, ProseMirror) is the heaviest code of the board page:
// loaded apart, from when a card opens (`loadEditor` in an effect), so "Edit" rarely
// waits. Meanwhile, an empty frame of the editor's size.
const loadEditor = () =>
  import('../../components/ui/rich-text/rich-text-editor').then(
    (module) => module.RichTextEditor,
  );
const RichTextEditor = dynamic(loadEditor, {
  ssr: false,
  loading: () => (
    <EditorFrame bar={null}>
      <div aria-busy className="min-h-45" />
    </EditorFrame>
  ),
});

/**
 * The card's description (design system Description), a rich text: shown
 * as is, with Edit; without one, "Add a description…". Edited in
 * the rich text editor: Save or Ctrl + Enter sends the document (emptied:
 * null; untouched: nothing; over 10 000 characters or refused by the API:
 * an error in the form),
 * Cancel or Escape puts it back without closing the modal.
 */
export function CardDescription({
  boardId,
  card,
  onWriting,
}: {
  boardId: string;
  card: Card;
  /** The card whose description is open in the editor; null once it closes. */
  onWriting?: (cardId: string | null) => void;
}) {
  const t = useTranslations('Card');
  const update = useUpdateCard(boardId);
  const { fail, clear } = useFailureToast();
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const [tooLong, setTooLong] = useState<number | null>(null);
  // A text the API refused (not a technical failure): said in the form.
  const [refused, setRefused] = useState<unknown>(null);
  const editor = useRef<RichTextHandle | null>(null);
  // The document as the editor first gave it: what "untouched" means.
  const start = useRef<string | null>(null);
  // Back to what opened the editor once it closes. A new object per
  // request, so asking twice still runs.
  const [focusOpener, setFocusOpener] = useState<object | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusOpener) opener.current?.focus();
  }, [focusOpener]);

  useEffect(() => {
    if (!editing || !onWriting) return;
    onWriting(card.id);
    return () => onWriting(null);
  }, [editing, onWriting, card.id]);

  useEffect(() => {
    void loadEditor();
  }, []);

  const open = () => {
    editor.current = null;
    setTooLong(null);
    setRefused(null);
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setTooLong(null);
    setRefused(null);
    if (focusStayed(document.getElementById(titleId)?.closest('section')))
      setFocusOpener({});
  };

  const save = (description: RichTextDoc | null) => {
    if (JSON.stringify(description) === start.current) {
      clear('cardDescription');
      close();
      return;
    }
    const length = richTextLength(description);
    if (length > DESCRIPTION_MAX) {
      setTooLong(length);
      return;
    }
    setTooLong(null);
    setRefused(null);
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
            fail('cardDescription', () => save(description));
          else setRefused(reason);
        },
      )
      .finally(() => setSending(false));
  };

  const saveTyped = () => {
    if (!sending && editor.current) save(editor.current.getDoc());
  };

  /** Ctrl/Cmd + Enter saves, Escape cancels; true when handled. */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      saveTyped();
      return true;
    }
    if (event.key === 'Escape' && !sending) {
      close();
      return true;
    }
    return false;
  };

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
          <RichTextEditor
            initialDoc={card.description}
            labelledBy={titleId}
            readOnly={sending}
            onReady={(handle) => {
              editor.current = handle;
              start.current = JSON.stringify(handle.getDoc());
              handle.focus();
            }}
            onKeyDown={onKeyDown}
          />
          {tooLong !== null && (
            <Alert>{t('descriptionTooLong', { count: tooLong })}</Alert>
          )}
          {refused !== null && <RequestAlert error={refused} />}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              busy={sending}
              onClick={saveTyped}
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
        <RichText doc={card.description} />
      )}
    </CardSection>
  );
}
