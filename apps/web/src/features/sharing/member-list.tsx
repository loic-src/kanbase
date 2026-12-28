'use client';

import type { BoardDetail, BoardMember, User } from '@kanbase/shared';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { displayName, initials } from '../account/initials';
import { ConfirmDialog } from '../boards/confirm-dialog';
import { PersonRow, sectionList, sectionTitle } from './person-row';
import { useRemoveMember } from './queries';

/** The owner, then the editors; only the owner can remove one. */
export function MemberList({
  board,
  user,
  afterRemoval,
}: {
  board: BoardDetail;
  user: User;
  /** Where the focus goes once a member is removed. */
  afterRemoval?: () => HTMLElement | null;
}) {
  const t = useTranslations('Share');
  const headingId = useId();
  const owner = board.role === 'OWNER';
  // Kept while its question fades out.
  const [target, setTarget] = useState<BoardMember | null>(null);
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const remove = useRemoveMember(board.id);

  return (
    <>
      {/* An editor's dialog is about nothing else: its title says it. */}
      <h3 id={headingId} className={owner ? sectionTitle : 'sr-only'}>
        {t('members')}
      </h3>
      <ul aria-labelledby={headingId} className={sectionList}>
        {(board.members ?? []).map((member) => {
          const name = displayName(member);
          return (
            <PersonRow
              key={member.id}
              picture={
                <Avatar personId={member.id} initials={initials(member)} />
              }
              name={
                <>
                  {name}
                  {member.id === user.id && (
                    <span className="font-normal text-ink-muted">
                      {' '}
                      {t('you')}
                    </span>
                  )}
                </>
              }
              detail={name === member.email ? null : member.email}
            >
              {member.role === 'OWNER' ? (
                <span className="text-[13px]/4 text-ink-muted">
                  {t('owner')}
                </span>
              ) : (
                owner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon
                    aria-label={t('removeNamed', { name })}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setTarget(member);
                      setAsking(true);
                    }}
                  >
                    <X aria-hidden strokeWidth={1.75} />
                  </Button>
                )
              )}
            </PersonRow>
          );
        })}
      </ul>
      {target && (
        <ConfirmDialog
          title={t('removeTitle', { name: displayName(target) })}
          text={t('removeText', {
            name: target.firstName.trim() || displayName(target),
          })}
          cancelLabel={t('cancel')}
          confirmLabel={t('remove')}
          open={asking}
          onOpenChange={setAsking}
          action={() => remove.mutateAsync(target.id)}
          failureId="memberRemove"
          returnFocus={() =>
            opener.current?.isConnected ? opener.current : afterRemoval?.()
          }
        />
      )}
    </>
  );
}
