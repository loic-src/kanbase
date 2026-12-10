'use client';

import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { fromToast } from './toast';

/*
 * Modal (Radix Dialog), the design system's kb-modal: a card 800 px wide at
 * most, 56 px from the top, over a scrim that covers the page; taller than
 * the window, it scrolls with the scrim. The only element with a shadow.
 */

function Modal(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="modal" {...props} />;
}

function ModalContent({
  className,
  children,
  onInteractOutside,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="modal-overlay"
        className="fixed inset-0 z-50 overflow-y-auto bg-scrim px-4 pt-14 pb-6 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 sm:px-6"
      >
        <DialogPrimitive.Content
          data-slot="modal-content"
          className={cn(
            'mx-auto w-full max-w-200 rounded-lg border border-line bg-card text-ink shadow-modal outline-hidden',
            'duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
            className,
          )}
          // A toast (Retry) is not outside: the modal stays open.
          onInteractOutside={(event) => {
            if (fromToast(event)) event.preventDefault();
            onInteractOutside?.(event);
          }}
          {...props}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  );
}

const ModalTitle = DialogPrimitive.Title;
const ModalDescription = DialogPrimitive.Description;
const ModalClose = DialogPrimitive.Close;

export { Modal, ModalClose, ModalContent, ModalDescription, ModalTitle };
