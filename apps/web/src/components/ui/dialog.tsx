'use client';

import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { fromToast } from './toast';

/*
 * Dialog (Radix, shadcn/ui's shape), restyled to the design system Modal
 * and Dialog: scrim, card, 12 px corners, 24 px padding, 420 px wide.
 * No close cross: Annuler and Escape close it, as in the design system.
 */

function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogContent({
  className,
  children,
  onInteractOutside,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-scrim data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          'fixed top-[12vh] left-1/2 z-50 max-h-[80vh] w-[calc(100%-2rem)] max-w-105 -translate-x-1/2 overflow-y-auto rounded-lg border border-line bg-card p-6 text-ink shadow-modal outline-hidden',
          'duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
          className,
        )}
        // A toast (Retry) is not outside: the box stays open.
        onInteractOutside={(event) => {
          if (fromToast(event)) event.preventDefault();
          onInteractOutside?.(event);
        }}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** The question or the action, 18 px / 700 (kb-dialog__title). */
function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('m-0 mb-2 text-lg/6 font-bold', className)}
      {...props}
    />
  );
}

/** What will happen, ink-muted (kb-dialog__text). */
function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('m-0 mb-5 text-sm/[22px] text-ink-muted', className)}
      {...props}
    />
  );
}

const DialogClose = DialogPrimitive.Close;

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle };
