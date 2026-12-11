'use client';

import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { fromToast } from './toast';

/*
 * Drawer (Radix Dialog), a modal panel along an edge of the window, the
 * whole height. On the right, the design system's kb-drawer: 400 px wide at
 * most (the whole width on a phone), without a scrim (a click beside it
 * closes it). On the left, the phone's menu (kb-sidebar--drawer): 304 px
 * at most, over a scrim. Escape and a close button close both.
 */

function Drawer(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="drawer" {...props} />;
}

const sides = {
  right: {
    overlay: '',
    content:
      'right-0 w-full max-w-100 border-l border-line shadow-drawer data-open:slide-in-from-right data-closed:slide-out-to-right motion-reduce:data-open:slide-in-from-right-0 motion-reduce:data-closed:slide-out-to-right-0',
  },
  left: {
    overlay:
      'bg-scrim duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
    content:
      'left-0 w-[min(304px,86%)] shadow-drawer-left data-open:slide-in-from-left data-closed:slide-out-to-left motion-reduce:data-open:slide-in-from-left-0 motion-reduce:data-closed:slide-out-to-left-0',
  },
};

function DrawerContent({
  side = 'right',
  className,
  children,
  onInteractOutside,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  side?: keyof typeof sides;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="drawer-overlay"
        className={cn('fixed inset-0 z-40', sides[side].overlay)}
      />
      <DialogPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          'fixed inset-y-0 z-40 flex flex-col bg-card text-ink outline-hidden',
          'duration-200 data-open:animate-in data-closed:animate-out motion-reduce:data-open:fade-in-0 motion-reduce:data-closed:fade-out-0',
          sides[side].content,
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
