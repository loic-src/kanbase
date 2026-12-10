'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from '../button';
import { Popover, PopoverAnchor, PopoverContent } from '../popover';
import { TextField } from '../text-field';

/** An address as typed, with https:// when it names no scheme. */
export function linkHref(typed: string): string {
  const url = typed.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`;
}

/**
 * The link box under the Lien tool: the address (prefilled on a link),
 * Enter or Apply sets it, emptied it removes the link. Escape closes it
 * alone.
 */
export function LinkPopover({
  open,
  onOpenChange,
  currentHref,
  onApply,
  onClosed,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentHref: string;
  /** The address to set, or null to remove the link. */
  onApply: (href: string | null) => void;
  /** After it closes: the focus goes back to the text. */
  onClosed: () => void;
  /** The tool it hangs from. */
  children: ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent
        className="w-72 p-3"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        {/* Mounted at each opening: starts from the current address. */}
        <LinkForm
          initialHref={currentHref}
          onApply={(href) => {
            onApply(href);
            onOpenChange(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function LinkForm({
  initialHref,
  onApply,
}: {
  initialHref: string;
  onApply: (href: string | null) => void;
}) {
  const t = useTranslations('RichText');
  const [url, setUrl] = useState(initialHref);
  const apply = () => onApply(url.trim() ? linkHref(url) : null);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <TextField
        label={t('linkUrl')}
        hint={t('linkHint')}
        type="text"
        inputMode="url"
        autoComplete="off"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            apply();
          }
        }}
      />
      <Button type="submit" variant="primary" size="sm" className="self-end">
        {t('linkApply')}
      </Button>
    </form>
  );
}
