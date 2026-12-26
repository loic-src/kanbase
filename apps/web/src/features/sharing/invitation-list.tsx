'use client';

import type { BoardDetail, Invitation } from '@kanbase/shared';
import { Mail, RotateCw, X } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useRefusalMessage } from './invite-form';
import { PersonRow, sectionList, sectionTitle } from './person-row';
import {
  useBoardInvitations,
  useCancelInvitation,
  useResendInvitation,
} from './queries';
import { isGone } from './refusal';

/** The invitations not answered yet, for the owner; expired ones too. */
export function InvitationList({
  board,
  onCancel,
}: {
  board: BoardDetail;
  /** A row left with the focus. */
  onCancel: () => void;
}) {
  const t = useTranslations('Share');
  const headingId = useId();
  const invitations = useBoardInvitations(board);
  // Here, not in the row, which goes away before the answer.
  const cancel = useCancelInvitation(board.id);
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const refusalMessage = useRefusalMessage();

  // Its toasts go with the dialog.
  useEffect(
    () => () => {
      clear('invitationCancel');
      clear('invitationResend');
    },
    [clear],
  );

  const send = (id: string) => {
    cancel.mutateAsync(id).then(
      () => clear('invitationCancel'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail('invitationCancel', () => send(id));
        else notify(refusalMessage(reason));
      },
    );
  };

  if (!invitations.data && invitations.error)
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]/[18px] text-ink-muted">
        <span className="flex-1">{t('invitationsFailed')}</span>
        <Button
          size="sm"
          busy={invitations.isFetching}
          onClick={() => void invitations.refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    );
  if (!invitations.data?.length) return null;
  return (
    <>
      <h3 id={headingId} className={sectionTitle}>
        {t('invitations')}
      </h3>
      <ul aria-labelledby={headingId} className={sectionList}>
        {invitations.data.map((invitation) => (
          <InvitationRow
            key={invitation.id}
            boardId={board.id}
            invitation={invitation}
            onCancel={() => {
              send(invitation.id);
              onCancel();
            }}
          />
        ))}
      </ul>
    </>
  );
}

function InvitationRow({
  boardId,
  invitation: { id, email, expiresAt },
  onCancel,
}: {
  boardId: string;
  invitation: Invitation;
  onCancel: () => void;
}) {
  const t = useTranslations('Share');
  const format = useFormatter();
  const resend = useResendInvitation(boardId);
  const refusalMessage = useRefusalMessage();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  // Read as the dialog opens: it does not stay open for days.
  const [now] = useState(() => Date.now());
  const until = new Date(expiresAt);
  const expired = until.getTime() <= now;

  const send = () => {
    resend.mutateAsync(id).then(
      () => {
        clear('invitationResend');
        notify(t('sent', { email }));
      },
      (reason: unknown) => {
        if (isTechnicalError(reason)) {
          fail('invitationResend', send);
          return;
        }
        clear('invitationResend');
        // Answered meanwhile: the list says the rest.
        notify(isGone(reason) ? t('gone', { email }) : refusalMessage(reason));
      },
    );
  };

  return (
    <PersonRow
      picture={
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-ink-muted">
          <Mail aria-hidden strokeWidth={1.75} className="size-4" />
        </span>
      }
      name={email}
      detail={
        expired ? (
          <span className="font-semibold text-danger">{t('expired')}</span>
        ) : (
          t('pending', {
            date: format.dateTime(until, { day: 'numeric', month: 'short' }),
          })
        )
      }
    >
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant={expired ? 'secondary' : 'ghost'}
          size="sm"
          busy={resend.isPending}
          aria-label={t('resendNamed', { email })}
          onClick={send}
          className="max-sm:w-7 max-sm:px-0"
        >
          <RotateCw aria-hidden strokeWidth={1.75} />
          <span className="max-sm:sr-only">{t('resend')}</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon
          aria-label={t('cancelNamed', { email })}
          onClick={onCancel}
        >
          <X aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
    </PersonRow>
  );
}
