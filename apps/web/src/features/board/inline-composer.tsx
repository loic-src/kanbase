'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Button } from '../../components/ui/button';
import { fieldBoxVariants } from '../../components/ui/text-field';
import { useFailureToast, type FailureId } from '../../lib/use-failure-toast';
import { cn } from '../../lib/utils';

/** A title on one line: what is pasted over several lines is joined. */
const oneLine = (value: string) => value.replace(/\s*[\r\n]+\s*/g, ' ');

/**
 * A field opened in place on the board (design system ListComposer): Enter
 * adds, empties the field and leaves it open for the next one; Escape or ✕
 * closes, and so does leaving it empty. It waits for the API (busy, read
 * only); a failure goes to a toast with Retry, the text stays.
 */
export function InlineComposer({
  label,
  submitLabel,
  maxLength,
  multiline = false,
  failure,
  add,
  onClose,
  className,
}: {
  label: string;
  submitLabel: string;
  maxLength: number;
  /** A card-shaped text area (a card's title) rather than an input. */
  multiline?: boolean;
  failure: FailureId;
  /** Sends the trimmed title; settles once it shows on the board. */
  add: (title: string) => Promise<unknown>;
  /** `refocus`: closed on purpose (Escape, ✕), not by leaving it. */
  onClose: (refocus: boolean) => void;
  className?: string;
}) {
  const t = useTranslations('Board');
  const { fail, clear } = useFailureToast();
  const [value, setValue] = useState('');
  // Set within the key press, so a second Enter finds it already sending.
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const send = (title: string) => {
    sending.current = true;
    setBusy(true);
    add(title)
      .then(
        () => {
          clear(failure);
          setValue('');
        },
        () => fail(failure, () => send(title)),
      )
      .finally(() => {
        sending.current = false;
        setBusy(false);
        // Back to the field, unless the user went elsewhere meanwhile.
        const focused = document.activeElement;
        if (
          !focused ||
          focused === document.body ||
          form.current?.contains(focused)
        ) {
          field.current?.focus();
        }
      });
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const title = value.trim();
    if (title && !sending.current) send(title);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
    }
  };

  // Leaving it empty closes it; with text, it stays for later.
  const onBlur = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (next && form.current?.contains(next)) return;
    if (value.trim() === '' && !sending.current) onClose(false);
  };

  const common = {
    ref: field,
    'aria-label': label,
    placeholder: label,
    maxLength,
    value,
    readOnly: busy,
    autoFocus: true,
    onChange: (event: { target: { value: string } }) =>
      setValue(oneLine(event.target.value)),
    onKeyDown,
    onBlur,
  };

  return (
    <form
      noValidate
      ref={form}
      onSubmit={submit}
      className={cn('flex flex-col gap-2.25', className)}
    >
      {multiline ? (
        <textarea
          {...common}
          rows={2}
          className="card-relief mb-0.75 block min-h-15.5 w-full resize-none overflow-hidden rounded-lg border border-edge bg-card px-3 py-2.5 text-sm/5 font-semibold text-ink field-sizing-content placeholder:font-normal placeholder:text-ink-muted focus:outline-2 focus:outline-offset-2 focus:outline-brand"
        />
      ) : (
        // The field always has the focus: its ring (3 px) is what the
        // eye measures from. A card's (4 px, over its 3 px relief edge) sits
        // as far from its button with that edge's margin: 2 px more here.
        <div
          className={cn(
            fieldBoxVariants({ size: 'md', invalid: false }),
            'mb-0.5',
          )}
        >
          <input
            {...common}
            type="text"
            className="min-w-0 flex-1 border-0 bg-transparent text-sm/5 text-ink outline-0 placeholder:text-ink-muted"
          />
        </div>
      )}
      <div className="flex items-center gap-1">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          busy={busy}
          disabled={value.trim() === ''}
          onBlur={onBlur}
          className="disabled:not-aria-busy:cursor-default disabled:not-aria-busy:opacity-50"
        >
          {busy ? t('adding') : submitLabel}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon
          aria-label={t('close')}
          onClick={() => onClose(true)}
          onBlur={onBlur}
        >
          <X aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
    </form>
  );
}
