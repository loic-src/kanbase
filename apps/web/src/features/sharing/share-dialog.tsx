'use client';

import type { BoardDetail, User } from '@kanbase/shared';
import { LogOut, UserPlus, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type Ref } from 'react';
import { AvatarStack } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { initials } from '../account/initials';
import { useOpenings } from '../boards/use-openings';
import { InvitationList } from './invitation-list';
import { InviteForm } from './invite-form';
import { LeaveBoardDialog } from './leave-board-dialog';
import { MemberList } from './member-list';

/**
 * Who is on the board, once it is shared, and the button that opens the
 * dialog: "Share" for the owner, "Members" for an editor, who cannot invite.
 * Nothing with an API that does not give the role yet.
 */
export function ShareButton({
  ref,
  board,
  onOpen,
}: {
  ref: Ref<HTMLButtonElement>;
  board: BoardDetail;
  onOpen: () => void;
}) {
  const t = useTranslations('Share');
  if (!board.role) return null;
  const owner = board.role === 'OWNER';
  const members = board.members ?? [];
  const Icon = owner ? UserPlus : Users;
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2 self-start">
      {members.length > 1 && (
        // For the mouse only: the button beside it does the same.
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          onClick={onOpen}
          className="hidden cursor-pointer border-0 bg-transparent p-0 sm:flex"
        >
          <AvatarStack
            people={members.map((member) => ({
              id: member.id,
              initials: initials(member),
            }))}
          />
        </button>
      )}
      <Button
        ref={ref}
        aria-haspopup="dialog"
        onClick={onOpen}
        className="max-sm:w-9 max-sm:px-0"
      >
        <Icon aria-hidden strokeWidth={1.75} />
        <span className="max-sm:sr-only">{t(owner ? 'share' : 'members')}</span>
      </Button>
    </div>
  );
}

interface ShareDialogProps {
  board: BoardDetail;
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once closed. */
  returnFocus: () => HTMLElement | null;
  /** An editor left the board from here. */
  onLeft: () => void;
}

/**
 * The people on a board. Its owner invites, resends or cancels an invitation
 * and removes members; an editor sees the members and can leave. The lists
 * follow the board, which others may change meanwhile.
 */
export function ShareDialog(props: ShareDialogProps) {
  const { board, open, onOpenChange, returnFocus } = props;
  const t = useTranslations('Share');
  const openings = useOpenings(open);
  const owner = board.role === 'OWNER';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-120"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus()?.focus();
        }}
      >
        <DialogTitle className="wrap-anywhere">
          {owner ? t('title', { title: board.title }) : t('membersTitle')}
        </DialogTitle>
        <DialogDescription className="mb-4">
          {t(owner ? 'text' : 'membersText')}
        </DialogDescription>
        {owner ? (
          <OwnerView key={openings} {...props} />
        ) : (
          <EditorView key={openings} {...props} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function OwnerView({ board, user }: ShareDialogProps) {
  const t = useTranslations('Share');
  const input = useRef<HTMLInputElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  // A row left with the button that had the focus.
  const focusForm = () => input.current ?? close.current;
  return (
    <>
      <InviteForm board={board} user={user} inputRef={input} />
      <MemberList board={board} user={user} afterRemoval={focusForm} />
      <InvitationList board={board} onCancel={() => focusForm()?.focus()} />
      <div className="mt-5 flex justify-end">
        <DialogClose asChild>
          <Button ref={close}>{t('close')}</Button>
        </DialogClose>
      </div>
    </>
  );
}

function EditorView({ board, user, onLeft }: ShareDialogProps) {
  const t = useTranslations('Share');
  const [leaving, setLeaving] = useState(false);
  const leaveButton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <MemberList board={board} user={user} />
      <div className="mt-5 flex flex-wrap justify-between gap-2">
        <Button
          ref={leaveButton}
          variant="danger"
          onClick={() => setLeaving(true)}
        >
          <LogOut aria-hidden strokeWidth={1.75} />
          {t('leave')}
        </Button>
        <DialogClose asChild>
          <Button className="ml-auto">{t('close')}</Button>
        </DialogClose>
      </div>
      <LeaveBoardDialog
        board={board}
        userId={user.id}
        open={leaving}
        onOpenChange={setLeaving}
        returnFocus={() => leaveButton.current}
        onLeft={onLeft}
      />
    </>
  );
}
