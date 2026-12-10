'use client';

import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { fromToast } from './toast';

/*
 * Drawer (Radix Dialog), the design system's kb-drawer: a panel along the
 * right edge, under the 64 px app header, 400 px wide at most (the whole
 * width on a phone). Modal, without a scrim: a click beside it closes it,
 * as do Escape and its close button.
 */

function Drawer(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerContent({
  className,
  children,
  onInteractOutside,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="drawer-overlay"
        className="fixed inset-0 z-40"
      />
      <DialogPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          'fixed top-16 right-0 bottom-0 z-40 flex w-full max-w-100 flex-col border-l border-line bg-card text-ink shadow-drawer outline-hidden',
          'duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right motion-reduce:data-open:fade-in-0 motion-reduce:data-open:slide-in-from-right-0 motion-reduce:data-closed:fade-out-0 motion-reduce:data-closed:slide-out-to-right-0',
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

const DrawerTitle = DialogPrimitive.Title;
const DrawerDescription = DialogPrimitive.Description;
const DrawerClose = DialogPrimitive.Close;

export { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle };
