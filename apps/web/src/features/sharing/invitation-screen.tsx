'use client';

import type { InvitationLink } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { AuthCard } from '../auth/auth-card';
import { RequestAlert } from '../auth/form-errors';
import { INVITATION, withNext } from '../auth/redirect';
import { useLogout, useMe } from '../auth/session';
import { useLinkToken } from '../auth/use-link-token';
import {
  forgetInvitation,
  keepInvitation,
  useKeptInvitation,
} from './invitation-store';
import { useAcceptLink, useDeclineLink, useInvitationLink } from './queries';
import { refusalOf } from './refusal';

const strong = (chunks: ReactNode) => (
  <strong className="font-semibold text-ink wrap-anywhere">{chunks}</strong>
);

const hasStatus = (error: unknown, status: number) =>
  error instanceof ApiError && error.status === status;

/**
 * Opened from the invitation email, signed in or not, then again once signed
 * in: the token is then the one kept in this tab.
 */
export function InvitationScreen({
  hasSession,
}: {
  /** Whether the request carried a session cookie (maybe stale). */
  hasSession: boolean;
}) {
  const t = useTranslations('Invitation');
  const inAddress = useLinkToken();
  const kept = useKeptInvitation();
  const token = inAddress ?? kept?.token ?? null;
  // Forgotten once answered, but still the one this page is about.
  const [shown, setShown] = useState<string | null>(null);
  if (token && token !== shown) setShown(token);

  if (inAddress === undefined || kept === undefined)
    return <AuthCard title={t('title')} subtitle={t('busy')} />;
  const current = token ?? shown;
  if (!current) return <Over />;
  return (
    <InvitationCard key={current} token={current} hasSession={hasSession} />
  );
}

/** The boards, or the sign-in page first when signed out. */
function OpenKanbase() {
  const t = useTranslations('Invitation');
  return (
    <Link
      href="/boards"
      className={buttonVariants({ variant: 'primary', size: 'lg' })}
    >
      {t('openKanbase')}
    </Link>
  );
}

function Over() {
  const t = useTranslations('Invitation');
  useEffect(forgetInvitation, []);
  return (
    <AuthCard title={t('overTitle')} subtitle={t('over')}>
      <OpenKanbase />
    </AuthCard>
  );
}

function InvitationCard({
  token,
  hasSession,
}: {
  token: string;
  hasSession: boolean;
}) {
  const t = useTranslations('Invitation');
  const router = useRouter();
  const queryClient = useQueryClient();
  const link = useInvitationLink(token);
  const me = useMe({ enabled: hasSession });
  const accept = useAcceptLink();
  const decline = useDeclineLink();
  const { fail, clear } = useFailureToast();
  // Kept busy until the board shows.
  const [joining, setJoining] = useState(false);

  const signedOut =
    hasStatus(me.error, 401) ||
    hasStatus(accept.error, 401) ||
    (!hasSession && !me.data);
  const failure =
    link.error ?? (me.error && !signedOut && !me.data ? me.error : null);

  if (
    [link.error, accept.error, decline.error].some((error) =>
      hasStatus(error, 400),
    )
  )
    return <Over />;
  if (decline.isSuccess)
    return (
      <AuthCard title={t('declinedTitle')} subtitle={t('declined')}>
        <OpenKanbase />
      </AuthCard>
    );
  if (failure)
    return (
      <AuthCard title={t('title')} subtitle={t('failed')}>
        <RequestAlert error={failure} />
        <Button
          variant="primary"
          size="lg"
          busy={link.isFetching || me.isFetching}
          onClick={() => {
            if (link.error) void link.refetch();
            if (me.error) void me.refetch();
          }}
        >
          {t('retry')}
        </Button>
      </AuthCard>
    );
  if (!link.data || (!me.data && !signedOut))
    return <AuthCard title={t('title')} subtitle={t('busy')} />;

  const { email, boardTitle, invitedBy, joined }: InvitationLink = link.data;
  const keep = () => keepInvitation({ token, email });
  const goSignIn = () => {
    keep();
    // A session ended while this page was open: forget its user, whom the
    // sign-in page would send straight back here, and what they could see.
    if (me.data) queryClient.clear();
  };
  const send = () => {
    setJoining(true);
    accept.mutateAsync(token).then(
      ({ boardId }) => {
        clear('invitationAccept');
        forgetInvitation();
        router.replace(`/boards/${boardId}`);
      },
      (reason: unknown) => {
        setJoining(false);
        if (isTechnicalError(reason)) fail('invitationAccept', send);
        else clear('invitationAccept');
      },
    );
  };
  const refuse = () => {
    decline.mutateAsync(token).then(
      () => {
        clear('invitationDecline');
        forgetInvitation();
      },
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail('invitationDecline', refuse);
        else clear('invitationDecline');
      },
    );
  };

  const board = (
    <p className="m-0 rounded-md bg-column px-3 py-2.5 text-base/6 font-bold wrap-anywhere">
      {boardTitle}
    </p>
  );
  const declineButton = !joined && (
    <Button
      variant="ghost"
      size="lg"
      busy={decline.isPending}
      disabled={joining}
      onClick={refuse}
    >
      {t('decline')}
    </Button>
  );
  const invited = t.rich('invited', { email: invitedBy, strong });

  if (signedOut)
    return (
      <AuthCard title={t('title')} subtitle={invited}>
        {board}
        <p className="m-0 text-sm text-ink-muted">
          {t.rich('useAddress', { email, strong })}
        </p>
        {/* Already joined: they have an account. */}
        {!joined && (
          <Link
            href={withNext('/signup', INVITATION)}
            onClick={goSignIn}
            className={buttonVariants({ variant: 'primary', size: 'lg' })}
          >
            {t('signUp')}
          </Link>
        )}
        <Link
          href={withNext('/login', INVITATION)}
          onClick={goSignIn}
          className={buttonVariants({
            variant: joined ? 'primary' : 'secondary',
            size: 'lg',
          })}
        >
          {t('signIn')}
        </Link>
        {declineButton}
      </AuthCard>
    );

  // Joined: the account may have changed its address since. The API says.
  if (
    refusalOf(accept.error) === 'OTHER_ADDRESS' ||
    (!joined && me.data!.email !== email)
  )
    return (
      <AuthCard
        title={t('otherTitle')}
        subtitle={t.rich('other', {
          invited: email,
          current: me.data!.email,
          strong,
        })}
      >
        {board}
        <SwitchAccount onLeave={keep} />
        <Link
          href="/boards"
          className={buttonVariants({ variant: 'ghost', size: 'lg' })}
        >
          {t('toBoards')}
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard
      title={t('title')}
      subtitle={joined ? t('alreadyJoined') : invited}
    >
      {accept.error && !isTechnicalError(accept.error) && (
        <RequestAlert error={accept.error} />
      )}
      {board}
      <Button variant="primary" size="lg" busy={joining} onClick={send}>
        {joined ? t('openBoard') : t('join')}
      </Button>
      {declineButton}
    </AuthCard>
  );
}

/** Signs out, then back here: the invited address may have no account yet. */
function SwitchAccount({ onLeave }: { onLeave: () => void }) {
  const t = useTranslations('Invitation');
  const logout = useLogout(INVITATION);
  const { fail } = useFailureToast();
  const leave = () => {
    onLeave();
    logout.mutate(undefined, {
      onError: (error) => {
        if (isTechnicalError(error)) fail('signOut', leave);
      },
    });
  };
  return (
    <Button
      variant="primary"
      size="lg"
      busy={logout.isPending || logout.isSuccess}
      onClick={leave}
    >
      {t('switch')}
    </Button>
  );
}
