'use client';

import type { BoardDetail } from '@kanbase/shared';
import { Archive, ArchiveRestore, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type CSSProperties } from 'react';
import { Button } from '../../components/ui/button';
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalTitle,
} from '../../components/ui/modal';
import { isTechnicalError } from '../../lib/api-errors';
import { colorHue } from '../../lib/colors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useChangeCard } from '../board/queries';
import { AssigneeSelect } from './assignee-select';
import { CardDescription } from './card-description';
import { CardTitleField } from './card-title-field';
import { Checklist } from './checklist';
import { DeleteCardDialog } from './delete-card-dialog';
import { DueDateField } from './due-date-field';
import { ListPicker } from './list-picker';
import { PrioritySelect } from './priority-select';
import type { BoardCard, BoardList } from './find-card';

/**
 * An open card (design system Modal): its list, title and properties.
 * Each field saves on its own; the modal closes with ✕, Escape or a click
 * on the scrim. `onCloseAutoFocus` says where the focus goes after.
 */
export function CardModal({
  board,
  card,
  list,
  onClose,
  onLeaving,
  onWriting,
  onCloseAutoFocus,
}: {
  board: BoardDetail;
  card: BoardCard;
  list: BoardList;
  onClose: () => void;
  /**
   * The card is about to leave the board (moved away, deleted); the
   * function it returns says it stays after all (the request failed).
   */
  onLeaving: () => () => void;
  /** The card whose description is being written; null once it is not. */
  onWriting: (cardId: string | null) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useTranslations('Card');
  const color = {
    '--list-color': `var(--list-${colorHue(list.color)})`,
  } as CSSProperties;
  const change = useChangeCard(board.id);
  const { fail, clear } = useFailureToast();
  const [deleting, setDeleting] = useState(false);

  // Archiving takes the card off the board, not out of reach: the modal
  // stays, and the card can still be changed. Shown at once; put back if
  // it fails.
  const setArchived = (archived: boolean) => {
    const id = archived ? 'cardArchive' : 'cardRestore';
    change.mutateAsync({ id: card.id, archived }).then(
      () => clear(id),
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail(id, () => setArchived(archived));
      },
    );
  };
  const restore = (
    <Button size="sm" onClick={() => setArchived(false)}>
      <ArchiveRestore aria-hidden strokeWidth={1.75} />
      {t('restore')}
    </Button>
  );

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ModalContent
        aria-describedby={undefined}
        // The modal itself takes the focus (its name, the card's title, is
        // read out): the title is not opened for typing, and no keyboard
        // springs up on a phone. Tab reaches the title first.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        // Escape in a field being changed only undoes the change there;
        // during a drag (checklist), it only cancels the drag.
        onEscapeKeyDown={(event) => {
          const target = event.target as Element | null;
          if (
            target?.closest('[data-own-escape]') ||
            document.querySelector('[role="dialog"] [data-dragging]')
          )
            event.preventDefault();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="flex items-start gap-2 pt-5 pr-4 pb-1 pl-6">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p
              style={color}
              className="m-0 flex items-center gap-1.5 pl-2.25 text-[13px]/[18px] font-semibold text-ink-muted"
            >
              <span aria-hidden className="list-slab" />
              <span className="min-w-0 wrap-anywhere">
                {t.rich('inList', {
                  list: list.title,
                  strong: (chunks) => (
                    // The font's space (2 px here) runs label and name together.
                    <strong className="ms-0.5 font-semibold text-ink">
                      {chunks}
                    </strong>
                  ),
                })}
              </span>
            </p>
            <ModalTitle className="sr-only">{card.title}</ModalTitle>
            <CardTitleField boardId={board.id} card={card} />
          </div>
          <ModalClose asChild>
            <Button variant="ghost" icon aria-label={t('close')}>
              <X aria-hidden strokeWidth={1.75} />
            </Button>
          </ModalClose>
        </div>
        {card.archived && (
          <div className="mx-6 mt-3 flex items-center gap-2.5 rounded-md border border-line bg-column py-2 pr-2 pl-3 text-[13px]/[18px] font-semibold">
            <Archive
              aria-hidden
              strokeWidth={1.75}
              className="size-4 shrink-0 text-ink-muted"
            />
            <span className="flex-1">{t('archived')}</span>
            {restore}
          </div>
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-6 px-6 pt-4 pb-6">
          <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-7">
            <CardDescription
              boardId={board.id}
              card={card}
              onWriting={onWriting}
            />
            <Checklist boardId={board.id} card={card} />
          </div>
          <div className="@container flex flex-[1_1_208px] flex-col gap-4">
            <AssigneeSelect board={board} card={card} />
            <PrioritySelect boardId={board.id} card={card} />
            <DueDateField boardId={board.id} card={card} />
            <ListPicker board={board} card={card} onLeaving={onLeaving} />
            {/* 16 px apart, so a click or a thumb aimed at one does not
                land on the other: stacked in the side column, side by side
                once the column takes the modal's width (a phone). */}
            <div className="grid gap-4 border-t border-line pt-4 @[16rem]:grid-cols-2">
              {card.archived ? (
                <Button
                  onClick={() => setArchived(false)}
                  className="justify-start @[16rem]:justify-center"
                >
                  <ArchiveRestore aria-hidden strokeWidth={1.75} />
                  {t('restore')}
                </Button>
              ) : (
                <Button
                  onClick={() => setArchived(true)}
                  className="justify-start @[16rem]:justify-center"
                >
                  <Archive aria-hidden strokeWidth={1.75} />
                  {t('archive')}
                </Button>
              )}
              <Button
                variant="danger"
                onClick={() => setDeleting(true)}
                className="justify-start @[16rem]:justify-center"
              >
                <Trash2 aria-hidden strokeWidth={1.75} />
                {t('delete')}
              </Button>
            </div>
          </div>
        </div>
        <DeleteCardDialog
          boardId={board.id}
          card={card}
          open={deleting}
          onOpenChange={setDeleting}
          onLeaving={onLeaving}
        />
      </ModalContent>
    </Modal>
  );
}
