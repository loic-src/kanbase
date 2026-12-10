'use client';

import { CircleAlert, X } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';

/**
 * Whether an interaction comes from a toast. A dialog open behind one
 * ignores it as « outside »: Retry must not close the box it retries for.
 */
export function fromToast(event: Event): boolean {
  return (
    event.target instanceof Element &&
    event.target.closest('[data-sonner-toaster]') !== null
  );
}

/** The stack at the top of the page (`toasterId`): the network's state. */
export const TOP_TOASTER = 'top';

/**
 * Where the toasts stack (design system kb-toasts): bottom left, 24 px from
 * the edges; the network's state at the top, centred (kb-toasts--top).
 * Sonner only places them: each toast draws itself.
 */
export function Toaster() {
  return (
    <>
      {/* A modal dialog sets pointer-events: none on the body: the toasts
          stay clickable over it. */}
      <Sonner
        className="pointer-events-auto"
        position="bottom-left"
        offset={24}
        mobileOffset={16}
        gap={8}
        toastOptions={{ unstyled: true }}
      />
      <Sonner
        id={TOP_TOASTER}
        className="pointer-events-auto"
        position="top-center"
        offset={24}
        mobileOffset={16}
        gap={8}
        // Sonner gives each toast a fixed width (356 px): the notice sits
        // in its middle, whether shorter or longer.
        toastOptions={{
          unstyled: true,
          className: 'flex w-full justify-center',
        }}
      />
    </>
  );
}

/**
 * A failed action (design system kb-toast): inverted colours (ink on paper
 * in light and dark alike), the action that failed, Retry, then Close.
 */
export function FailureToast({
  message,
  retryLabel,
  closeLabel,
  onRetry,
  onClose,
}: {
  message: string;
  retryLabel: string;
  closeLabel: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <div
      role="alert"
      className="inline-flex min-h-11 w-max max-w-[min(520px,calc(100vw-32px))] items-center gap-2.5 rounded-md bg-ink py-2 pr-2 pl-3.5 text-sm/5 font-medium text-paper shadow-toast"
    >
      <CircleAlert
        aria-hidden
        strokeWidth={1.75}
        className="size-4.5 shrink-0"
      />
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="h-7 shrink-0 cursor-pointer rounded-sm px-2.5 text-[13px]/[18px] font-bold text-paper underline underline-offset-3 hover:bg-paper/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
      >
        {retryLabel}
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-paper hover:bg-paper/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
      >
        <X aria-hidden strokeWidth={1.75} className="size-4" />
      </button>
    </div>
  );
}

/**
 * Something that happened elsewhere than in view, without error (design
 * system kb-toast--plain): inverted colours, no button, announced politely.
 */
export function InfoToast({ message }: { message: string }) {
  return (
    <output className="inline-flex min-h-11 w-max max-w-[min(520px,calc(100vw-32px))] items-center rounded-md bg-ink px-3.5 py-2 text-sm/5 font-medium text-paper shadow-toast">
      {message}
    </output>
  );
}
