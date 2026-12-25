'use client';

import type { ReceivedInvitation } from '@kanbase/shared';
import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import {
  useAcceptInvitation,
  useDeclineInvitation,
  useReceivedInvitations,
} from './queries';
import { isGone } from './refusal';

/**
 * The invitations waiting for an answer, above the boards. Nothing shows
 * while they load, nor if they cannot be: the page is about the boards.
 * `onGone`: a row left with the focus.
 */
export function ReceivedInvitations({ onGone }: { onGone: () => void }) {
  const t = useTranslations('Received');
  const { data } = useReceivedInvitations();
  // Here, not in the row, which goes away before the answer.
  const decline = useDeclineInvitation();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const te = useTranslations();

  const refuse = (id: string) => {
    decline.mutateAsync(id).then(
      () => clear('invitationDecline'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) {
          fail('invitationDecline', () => refuse(id));
          return;
        }
        const { key, values } = describeError(reason);
        notify(te(key, values));
      },
    );
  };

  if (!data?.length) return null;
  return (
    <ul
      aria-label={t('title')}
      className="m-0 mb-6 flex list-none flex-col gap-2 p-0"
    >
      {data.map((invitation) => (
        <InvitationRow
          key={invitation.id}
          invitation={invitation}
          onDecline={() => {
            refuse(invitation.id);
            onGone();
          }}
        />
      ))}
    </ul>
  );
}

function InvitationRow({
  invitation: { id, boardTitle, invitedBy },
  onDecline,
}: {
  invitation: ReceivedInvitation;
  onDecline: () => void;
}) {
  const t = useTranslations('Received');
  const te = useTranslations();
  const router = useRouter();
  const accept = useAcceptInvitation();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  // Kept busy until the board shows.
  const [joining, setJoining] = useState(false);

  const join = () => {
    setJoining(true);
    accept.mutateAsync(id).then(
      ({ boardId }) => {
        clear('invitationAccept');
        router.push(`/boards/${boardId}`);
      },
      (reason: unknown) => {
        setJoining(false);
        if (isTechnicalError(reason)) {
          fail('invitationAccept', join);
          return;
        }
        clear('invitationAccept');
        if (isGone(reason)) {
          notify(t('gone'));
          return;
        }
        const { key, values } = describeError(reason);
        notify(te(key, values));
      },
    );
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-card px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-column text-ink-muted">
        <Mail aria-hidden strokeWidth={1.75} className="size-4" />
      </span>
      <div className="min-w-0 flex-1 basis-50">
        <p className="m-0 text-sm/5 font-bold wrap-anywhere">{boardTitle}</p>
        <p className="m-0 text-[13px]/5 text-ink-muted wrap-anywhere">
          {t('invited', { email: invitedBy })}
        </p>
      </div>
      <div className="ml-auto flex gap-2">
        <Button
          variant="ghost"
          aria-label={t('declineNamed', { title: boardTitle })}
          disabled={joining}
          onClick={onDecline}
        >
          {t('decline')}
        </Button>
        <Button
          variant="primary"
          aria-label={t('joinNamed', { title: boardTitle })}
          busy={joining}
          onClick={join}
        >
          {t('join')}
        </Button>
      </div>
    </li>
  );
}
