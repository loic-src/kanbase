'use client';

import type { JoinedBoard, User } from '@kanbase/shared';
import { Check, Mail, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '../../components/ui/dialog';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/utils';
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
import { PersonRow, sectionList } from './person-row';
import { isGone } from './refusal';

/** The boards named in the line that sums them up. */
const NAMED = 2;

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
 * while they load, nor if they cannot be: the page is about the boards. One is
 * answered in place, and joining opens its board; more are summed up in a line
 * of the same height, and answered in a dialog that stays open meanwhile.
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
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  // Joined since the dialog opened: they stay in it, each at its place.
  const [joined, setJoined] = useState<Joined[]>([]);
  const close = useRef<HTMLButtonElement>(null);
  const view = useRef<HTMLButtonElement>(null);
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
    // Closing, the dialog gives the focus back itself.
    if (open) close.current?.focus();
    else onGone();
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

  const all: Row[] = data.map((invitation) => ({
    ...invitation,
    join: () => accept.mutateAsync(invitation.id),
    isOver: isGone,
    decline: () => decline.mutateAsync(invitation.id),
  }));
  if (kept && !declining)
    all.unshift({
      ...kept,
      id: 'link',
      join: () => acceptLink.mutateAsync(kept.token),
      isOver: isLinkOver,
      onOver: forgetInvitation,
      decline: () => refuseLink(kept.token),
    });
  const rows = all.filter(({ id }) => !joined.some(({ row }) => row.id === id));
  // Nothing left in the dialog: closed for good, not until the next one comes.
  if (open && rows.length === 0 && joined.length === 0) setOpen(false);

  // Joined, but still there, busy, until its board shows.
  const alone = opening ?? (rows.length === 1 && !open ? rows[0] : undefined);
  const named = rows.slice(0, NAMED).map(({ boardTitle }) => boardTitle);
  if (rows.length > NAMED)
    named.push(t('others', { count: rows.length - NAMED }));
  const lines: ReactElement[] = rows.map((row, index) => (
    <InvitationLine
      key={row.id}
      row={row}
      onJoined={(boardId) =>
        setJoined((now) => [
          ...now,
          {
            row,
            boardId,
            index: index + now.filter((other) => other.index <= index).length,
          },
        ])
      }
      onDecline={() => refuse(row.decline)}
    />
  ));
  for (const line of joined.toSorted((a, b) => a.index - b.index))
    lines.splice(line.index, 0, <JoinedLine key={line.row.id} {...line} />);

  return (
    <>
      {alone ? (
        <ul aria-label={t('title')} className="m-0 mb-6 list-none p-0">
          <InvitationCard
            key={alone.id}
            row={alone}
            onJoined={() => setOpening(alone)}
            onDecline={() => refuse(alone.decline)}
          />
        </ul>
      ) : (
        rows.length > 0 && (
          <section
            aria-label={t('title')}
            className={cn(card, 'mb-6 flex items-center gap-3')}
          >
            <Mark icon={Mail} />
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm/5 font-bold">
                {t('waiting', { count: rows.length })}
              </p>
              <p className="m-0 truncate text-[13px]/5 text-ink-muted">
                {new Intl.ListFormat(locale).format(named)}
              </p>
            </div>
            <Button
              ref={view}
              variant="primary"
              aria-haspopup="dialog"
              onClick={() => {
                setJoined([]);
                setOpen(true);
              }}
            >
              {t('view')}
            </Button>
          </section>
        )
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="flex max-w-140 flex-col"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (view.current) view.current.focus();
            else onGone();
          }}
        >
          <DialogTitle>
            {rows.length > 0
              ? t('waiting', { count: rows.length })
              : t('title')}
          </DialogTitle>
          {/* The list scrolls, not the dialog: "Close" stays in view. */}
          <ul
            aria-label={t('title')}
            className={cn(
              sectionList,
              'relative -mx-6 min-h-0 divide-y divide-line overflow-y-auto px-6 *:py-2',
            )}
          >
            {lines}
          </ul>
          <div className="mt-5 flex justify-end">
            <DialogClose asChild>
              <Button ref={close}>{t('close')}</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface Joined {
  row: Row;
  boardId: string;
  /** Its place in the dialog. */
  index: number;
}

interface RowProps {
  row: Row;
  onJoined: (boardId: string) => void;
  onDecline: () => void;
}

const card = 'rounded-lg border border-line bg-card px-4 py-3';

/** The round picture of a row. */
const Mark = ({
  icon: Icon,
  className,
}: {
  icon: LucideIcon;
  className?: string;
}) => (
  <span
    className={cn(
      'flex size-8 shrink-0 items-center justify-center rounded-full bg-column text-ink-muted',
      className,
    )}
  >
    <Icon aria-hidden strokeWidth={1.75} className="size-4" />
  </span>
);
// In the dialog, a phone needs the room for the text.
const inDialog = 'max-sm:hidden';

/** Sends "Join"; `joining` until it fails, for good once joined. */
function useJoin(
  { join: send, isOver, onOver }: Row,
  onJoined: (boardId: string) => void,
) {
  const t = useTranslations('Received');
  const te = useTranslations();
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const [joining, setJoining] = useState(false);

  const join = () => {
    setJoining(true);
    send().then(
      ({ boardId }) => {
        clear('invitationAccept');
        onJoined(boardId);
        onOver?.();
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
  return { join, joining };
}

function Answers({
  row,
  onJoined,
  onDecline,
  size,
}: RowProps & { size?: 'sm' }) {
  const t = useTranslations('Received');
  const { join, joining } = useJoin(row, onJoined);
  const title = row.boardTitle;
  return (
    <div className="ml-auto flex shrink-0 gap-2">
      <Button
        variant="ghost"
        size={size}
        aria-label={t('declineNamed', { title })}
        disabled={joining}
        onClick={onDecline}
      >
        {t('decline')}
      </Button>
      <Button
        variant="primary"
        size={size}
        aria-label={t('joinNamed', { title })}
        busy={joining}
        onClick={join}
      >
        {t('join')}
      </Button>
    </div>
  );
}

/** The only invitation, on the page: joining opens the board. */
function InvitationCard({ row, onJoined, onDecline }: RowProps) {
  const t = useTranslations('Received');
  const router = useRouter();
  return (
    <li className={cn(card, 'flex flex-wrap items-center gap-x-3 gap-y-2')}>
      <Mark icon={Mail} />
      <div className="min-w-0 flex-1 basis-50">
        <p className="m-0 text-sm/5 font-bold wrap-anywhere">
          {row.boardTitle}
        </p>
        <p className="m-0 text-[13px]/5 text-ink-muted wrap-anywhere">
          {t('invited', { email: row.invitedBy })}
        </p>
      </div>
      <Answers
        row={row}
        onJoined={(boardId) => {
          onJoined(boardId);
          router.push(`/boards/${boardId}`);
        }}
        onDecline={onDecline}
      />
    </li>
  );
}

/** One of several, in the dialog. */
function InvitationLine(props: RowProps) {
  const t = useTranslations('Received');
  const { boardTitle, invitedBy } = props.row;
  return (
    <PersonRow
      picture={<Mark icon={Mail} className={inDialog} />}
      name={boardTitle}
      detail={t('invitedBy', { email: invitedBy })}
      stacked
    >
      <Answers {...props} size="sm" />
    </PersonRow>
  );
}

function JoinedLine({ row: { boardTitle }, boardId }: Joined) {
  const t = useTranslations('Received');
  const link = useRef<HTMLAnchorElement>(null);
  // It takes the place of "Join", which had the focus, unless it has moved on.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) link.current?.focus();
  }, []);
  return (
    <PersonRow
      picture={
        <Mark
          icon={Check}
          className={cn(inDialog, 'bg-brand-text/10 text-brand-text')}
        />
      }
      name={boardTitle}
      detail={t('joined')}
    >
      <Link
        ref={link}
        href={`/boards/${boardId}`}
        aria-label={t('openNamed', { title: boardTitle })}
        className={buttonVariants({ size: 'sm' })}
      >
        {t('open')}
      </Link>
    </PersonRow>
  );
}
