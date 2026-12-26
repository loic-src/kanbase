'use client';

import type { JoinedBoard, User } from '@kanbase/shared';
import { ChevronDown, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { ApiError } from '../../lib/api';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { forgetInvitation, useKeptInvitation } from './invitation-store';
import {
  useAcceptInvitation,
  useAcceptLink,
  useDeclineInvitation,
  useDeclineLink,
  useInvitationLink,
  useReceivedInvitations,
} from './queries';
import { isGone } from './refusal';

/** Shown at first: more would push the boards down the page. */
const SHOWN_FIRST = 3;

/** A link expired, canceled, or declined elsewhere. */
const isLinkOver = (error: unknown) =>
  error instanceof ApiError && error.status === 400;

/**
 * The invitation a new account came from, not answered yet. The API lists
 * none until the address is confirmed, but the link, kept in this tab, proves
 * that its email was read.
 */
function useKeptLink(user: User) {
  const kept = useKeptInvitation();
  const mine = kept?.email === user.email;
  const token = mine && user.emailVerified === false ? kept.token : null;
  const link = useInvitationLink(token);
  // Nothing left to answer, or listed by the API now that the address is
  // confirmed.
  const over =
    isLinkOver(link.error) ||
    (token !== null && link.data?.joined) ||
    (mine && user.emailVerified === true);
  useEffect(() => {
    if (over) forgetInvitation();
  }, [over]);
  return token && link.data && !link.data.joined
    ? { token, ...link.data }
    : null;
}

interface Row {
  id: string;
  boardTitle: string;
  invitedBy: string;
  join: () => Promise<JoinedBoard>;
  /** Whether a refusal means that it can no longer be answered. */
  isOver: (error: unknown) => boolean;
  /** Joined, or no longer valid. */
  onOver?: () => void;
  decline: () => Promise<unknown>;
}

/**
 * The invitations waiting for an answer, above the boards. Nothing shows
 * while they load, nor if they cannot be: the page is about the boards.
 * `onGone`: a row left with the focus.
 */
export function ReceivedInvitations({
  user,
  onGone,
}: {
  user: User;
  onGone: () => void;
}) {
  const t = useTranslations('Received');
  const te = useTranslations();
  const { data = [] } = useReceivedInvitations();
  const kept = useKeptLink(user);
  const accept = useAcceptInvitation();
  const acceptLink = useAcceptLink();
  // Here, not in the row, which goes away before the answer.
  const decline = useDeclineInvitation();
  const declineLink = useDeclineLink();
  const [opening, setOpening] = useState<Row | null>(null);
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const [declining, setDeclining] = useState(false);
  const { fail, clear } = useFailureToast();
  const notify = useNotice();

  const refuse = (send: () => Promise<unknown>) => {
    send().then(
      () => clear('invitationDecline'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) {
          fail('invitationDecline', () => refuse(send));
          return;
        }
        const { key, values } = describeError(reason);
        notify(te(key, values));
      },
    );
    onGone();
  };
  /** Off the page at once, back if it fails. One already over is declined. */
  const refuseLink = async (token: string) => {
    setDeclining(true);
    try {
      await declineLink.mutateAsync(token);
      forgetInvitation();
    } catch (error) {
      if (!isLinkOver(error)) throw error;
      forgetInvitation();
    } finally {
      setDeclining(false);
    }
  };

  const rows: Row[] = data.map((invitation) => ({
    ...invitation,
    join: () => accept.mutateAsync(invitation.id),
    isOver: isGone,
    decline: () => decline.mutateAsync(invitation.id),
  }));
  if (kept && !declining)
    rows.unshift({
      ...kept,
      id: 'link',
      join: () => acceptLink.mutateAsync(kept.token),
      isOver: isLinkOver,
      onOver: forgetInvitation,
      decline: () => refuseLink(kept.token),
    });
  // Answered, but still there, busy, until its board shows.
  if (opening && !rows.some(({ id }) => id === opening.id))
    rows.unshift(opening);
  if (rows.length === 0) return null;
  const hidden = rows.length - SHOWN_FIRST;
  return (
    <div className="mb-6 flex flex-col items-start gap-2">
      <ul
        id={listId}
        aria-label={t('title')}
        className="m-0 flex w-full list-none flex-col gap-2 p-0"
      >
        {(expanded ? rows : rows.slice(0, SHOWN_FIRST)).map((row) => (
          <InvitationRow
            key={row.id}
            row={row}
            onJoined={() => setOpening(row)}
            onDecline={() => refuse(row.decline)}
          />
        ))}
      </ul>
      {hidden > 0 && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown
            aria-hidden
            strokeWidth={1.75}
            className={expanded ? 'rotate-180' : undefined}
          />
          {expanded ? t('less') : t('more', { count: hidden })}
        </Button>
      )}
    </div>
  );
}

function InvitationRow({
  row: { boardTitle, invitedBy, join: send, isOver, onOver },
  onJoined,
  onDecline,
}: {
  row: Row;
  onJoined: () => void;
  onDecline: () => void;
}) {
  const t = useTranslations('Received');
  const te = useTranslations();
  const router = useRouter();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  // Kept busy until the board shows.
  const [joining, setJoining] = useState(false);

  const join = () => {
    setJoining(true);
    send().then(
      ({ boardId }) => {
        clear('invitationAccept');
        onJoined();
        onOver?.();
        router.push(`/boards/${boardId}`);
      },
      (reason: unknown) => {
        setJoining(false);
        if (isTechnicalError(reason)) {
          fail('invitationAccept', join);
          return;
        }
        clear('invitationAccept');
        if (isOver(reason)) {
          onOver?.();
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
