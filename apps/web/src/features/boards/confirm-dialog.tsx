'use client';

import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { Button } from '../../components/ui/button';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast, type FailureId } from '../../lib/use-failure-toast';
import { RequestAlert } from '../auth/form-errors';
import { useOpenings } from './use-openings';

interface Confirmation {
  cancelLabel: string;
  confirmLabel: string;
  /** What is confirmed; the dialog waits for it, then closes. */
  action: () => Promise<unknown>;
  /** The toast of a technical failure (network, server); the dialog stays. */
  failureId: FailureId;
  /** Once done, before closing (e.g. to leave the board's page). */
  onDone?: () => void;
}

/** A question before something that cannot be undone from here. */
export function ConfirmDialog({
  title,
  text,
  open,
  onOpenChange,
  returnFocus,
  ...confirmation
}: Confirmation & {
  title: string;
  text: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed (default: the button that opened it). */
  returnFocus?: () => HTMLElement | null | undefined;
}) {
  const openings = useOpenings(open);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          const target = returnFocus?.();
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
        <AlertDialogDescription className="wrap-anywhere">
          {text}
        </AlertDialogDescription>
        <ConfirmActions
          key={openings}
          {...confirmation}
          onClose={() => onOpenChange(false)}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ConfirmActions({
  cancelLabel,
  confirmLabel,
  action,
  failureId,
  onDone,
  onClose,
}: Confirmation & { onClose: () => void }) {
  // Set within the click, so a second click finds the button disabled.
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);
  const { fail, clear } = useFailureToast();

  // Its toast goes with the dialog.
  useEffect(() => () => clear(failureId), [clear, failureId]);

  const send = () => {
    setSending(true);
    setRefusal(null);
    action().then(
      () => {
        clear(failureId);
        onDone?.();
        onClose();
      },
      (reason: unknown) => {
        setSending(false);
        if (isTechnicalError(reason)) fail(failureId, send);
        else setRefusal(reason);
      },
    );
  };

  return (
    <>
      {refusal !== null && (
        <div className="mb-4">
          <RequestAlert error={refusal} />
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <AlertDialogCancel asChild>
          <Button>{cancelLabel}</Button>
        </AlertDialogCancel>
        <Button
          variant="danger-solid"
          busy={sending}
          onClick={() => {
            if (!sending) send();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}
