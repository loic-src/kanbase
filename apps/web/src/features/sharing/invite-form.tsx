'use client';

import type { BoardDetail, User } from '@kanbase/shared';
import { BOARD_PEOPLE_MAX } from '@kanbase/shared';
import { Mail, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/text-field';
import { ApiError } from '../../lib/api';
import { describeError, isTechnicalError } from '../../lib/api-errors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useSendLink } from '../account/use-send-link';
import { useFieldMessage } from '../auth/form-errors';
import { validateForgotPassword } from '../auth/validation';
import { useInvite } from './queries';
import { refusalOf } from './refusal';

/** Why the API refused to send an invitation, in the user's words. */
export function useRefusalMessage() {
  const t = useTranslations();
  return (error: unknown): string => {
    const code = refusalOf(error);
    if (code) return t(`Share.refusals.${code}`, { max: BOARD_PEOPLE_MAX });
    const { key, values } = describeError(error);
    return t(key, values);
  };
}

/** Invites by email, one address at a time; or says what is needed first. */
export function InviteForm({
  board,
  user,
  inputRef,
}: {
  board: BoardDetail;
  user: User;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations('Share');
  const fieldMessage = useFieldMessage();
  const refusalMessage = useRefusalMessage();
  const invite = useInvite(board.id);
  const { fail, clear } = useFailureToast();
  const notify = useNotice();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<ReactNode>();
  // Set within the click, so a second click finds it already sending.
  const [sending, setSending] = useState(false);

  // Its toast goes with the dialog.
  useEffect(() => () => clear('invite'), [clear]);

  if (user.emailVerified === false) return <ConfirmFirst email={user.email} />;

  const send = (typed: string) => {
    const address = typed.trim();
    setSending(true);
    setError(undefined);
    invite.mutateAsync(address).then(
      () => {
        setSending(false);
        clear('invite');
        notify(t('sent', { email: address }));
        // Unless another one is being typed already.
        setEmail((now) => (now === typed ? '' : now));
        inputRef.current?.focus();
      },
      (reason: unknown) => {
        setSending(false);
        if (isTechnicalError(reason)) {
          fail('invite', () => send(typed));
          return;
        }
        clear('invite');
        setError(
          reason instanceof ApiError && reason.status === 400
            ? fieldMessage({ key: 'emailInvalid' })
            : refusalMessage(reason),
        );
        inputRef.current?.focus();
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const invalid = validateForgotPassword({ email }).email;
    if (invalid) {
      setError(fieldMessage(invalid));
      inputRef.current?.focus();
      return;
    }
    send(email);
  };

  return (
    <form noValidate onSubmit={submit} className="flex items-start gap-2">
      <TextField
        ref={inputRef}
        type="email"
        autoComplete="off"
        // Someone else's address: password managers must leave it alone. Taking
        // it for a sign-in, they open a menu over the dialog and its buttons.
        // Bitwarden heeds only the word "find" in the name (as in a search).
        name="find-person"
        data-1p-ignore=""
        data-lpignore="true"
        className="flex-1"
        label={t('email')}
        placeholder={t('emailPlaceholder')}
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setError(undefined);
        }}
        error={error}
      />
      {/* Level with the field, below its label. */}
      <Button type="submit" variant="primary" busy={sending} className="mt-5.5">
        <UserPlus aria-hidden strokeWidth={1.75} />
        {t('invite')}
      </Button>
    </form>
  );
}

/** The API sends no invitation from an address not confirmed. */
function ConfirmFirst({ email }: { email: string }) {
  const t = useTranslations('Share');
  const { send, sending } = useSendLink();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-brand-text/35 bg-brand-text/10 px-3 py-3">
      <Mail
        aria-hidden
        strokeWidth={1.75}
        className="size-4 shrink-0 text-brand-text"
      />
      <p className="m-0 min-w-0 flex-1 basis-48 text-sm/5 wrap-anywhere">
        {t.rich('confirmFirst', {
          email,
          strong: (chunks) => (
            <strong className="font-semibold">{chunks}</strong>
          ),
        })}
      </p>
      <Button size="sm" busy={sending} onClick={() => send(email)}>
        {t('sendLink')}
      </Button>
    </div>
  );
}
