'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils';

/**
 * The board's description under its title: two lines at most, about as tall
 * as the filters beside it, so that a long one does not push the lists down.
 * Longer, a button at the end of the second line shows it in full. The whole
 * text stays in the page either way, for a screen reader or a search.
 */
export function BoardDescription({ text }: { text: string }) {
  const t = useTranslations('Board');
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const content = useRef<HTMLSpanElement>(null);

  // The text keeps its full height inside the cut paragraph: this follows the
  // text, the width and the font. Not while open: the button, then at the end
  // of the text, could add the very line that decides whether it shows.
  useEffect(() => {
    const element = content.current;
    if (open || !element) return;
    const observer = new ResizeObserver(() =>
      setCut(element.offsetHeight > element.parentElement!.clientHeight),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  return (
    <p
      className={cn(
        'relative m-0 max-w-160 text-sm/5 text-ink-muted wrap-anywhere xl:col-start-1 xl:row-start-2',
        !open && 'max-h-10 overflow-hidden',
      )}
    >
      <span ref={content} className={open ? undefined : 'block'}>
        {text}
      </span>
      {(open || cut) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={cn(
            'cursor-pointer rounded-sm border-0 bg-paper p-0 font-semibold text-ink hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
            open
              ? 'ml-1.5'
              : // Over the end of the second line, which fades out under it.
                'absolute right-0 bottom-0 pl-1.5 before:absolute before:inset-y-0 before:right-full before:w-10 before:bg-linear-to-r before:from-transparent before:to-paper',
          )}
        >
          {open ? t('showLess') : t('showMore')}
        </button>
      )}
    </p>
  );
}

/** In its place, what the board's tile says too: in italics, nobody wrote it. */
export function NoBoardDescription() {
  const t = useTranslations('Boards');
  return (
    <p className="m-0 text-sm/5 text-ink-muted italic xl:col-start-1 xl:row-start-2">
      {t('noDescription')}
    </p>
  );
}
