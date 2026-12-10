'use client';

import type { BoardDetail } from '@kanbase/shared';
import { Archive, ArchiveRestore, Search, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '../../components/ui/drawer';
import { Highlighted } from '../../components/ui/highlighted';
import { SearchField } from '../../components/ui/search-field';
import { isTechnicalError } from '../../lib/api-errors';
import { colorHue } from '../../lib/colors';
import { useFailureToast } from '../../lib/use-failure-toast';
import { PRIORITY_TONES } from '../board/board-card-item';
import { DescriptionMatch } from '../board/description-match';
import { useChangeCard } from '../board/queries';
import { useOpenings } from '../boards/use-openings';
import { DeleteCardDialog } from '../card/delete-card-dialog';
import { archivedCards, type ArchivedCard } from './archived-cards';

/**
 * A board's archives (design system Drawer): its archived cards, in the
 * board's order, with a search; each opens in its modal, is restored (back
 * to its place, at once; it comes back here if that fails) or deleted
 * after a confirmation (waiting for the board to reload). The search
 * starts empty at each opening.
 */
export function ArchivesDrawer({
  board,
  open,
  onOpenChange,
  onOpenCard,
  onCloseAutoFocus,
}: {
  board: BoardDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenCard: (cardId: string) => void;
  /** Where the focus goes once closed. */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const t = useTranslations('Archives');
  const openings = useOpenings(open);
  const total = archivedCards(board, '').length;
  // Kept here, not in the list (gone while closed): a restore on its way
  // stays so when the archives open again.
  const [restoring, setRestoring] = useState<ReadonlySet<string>>(new Set());
  const restoringNow = useRef(new Set<string>());
  const pending = {
    has: (id: string) => restoring.has(id),
    /** Marks a restore as started; false when one is already on its way. */
    start: (id: string) => {
      if (restoringNow.current.has(id)) return false;
      restoringNow.current.add(id);
      setRestoring(new Set(restoringNow.current));
      return true;
    },
    end: (id: string) => {
      restoringNow.current.delete(id);
      setRestoring(new Set(restoringNow.current));
    },
  };
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        onCloseAutoFocus={onCloseAutoFocus}
        // Escape in a filled search only clears it.
        onEscapeKeyDown={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('[data-own-escape]')
          )
            event.preventDefault();
        }}
      >
        <div className="flex items-center gap-2 pt-4 pr-4 pb-1 pl-6">
          <Archive
            aria-hidden
            strokeWidth={1.75}
            className="size-5 shrink-0 text-ink-muted"
          />
          <DrawerTitle
            tabIndex={-1}
            data-archives-title=""
            className="m-0 flex flex-1 items-center gap-2 text-lg/6 font-bold outline-hidden"
          >
            {t('title')}
            {total > 0 && (
              <>
                {' '}
                <Count>{total}</Count>
              </>
            )}
          </DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" icon aria-label={t('close')}>
              <X aria-hidden strokeWidth={1.75} />
            </Button>
          </DrawerClose>
        </div>
        <DrawerDescription className="m-0 px-6 pb-4 text-[13px]/5 text-ink-muted">
          {t('intro')}
        </DrawerDescription>
        <ArchivedList
          key={openings}
          board={board}
          empty={total === 0}
          pending={pending}
          onOpenCard={onOpenCard}
        />
      </DrawerContent>
    </Drawer>
  );
}

interface PendingRestores {
  has: (id: string) => boolean;
  start: (id: string) => boolean;
  end: (id: string) => void;
}

function ArchivedList({
  board,
  empty,
  pending,
  onOpenCard,
}: {
  board: BoardDetail;
  empty: boolean;
  pending: PendingRestores;
  onOpenCard: (cardId: string) => void;
}) {
  const t = useTranslations('Archives');
  const [query, setQuery] = useState('');
  const shown = archivedCards(board, query);
  const change = useChangeCard(board.id);
  const { fail, clear } = useFailureToast();
  const [removing, setRemoving] = useState<{ id: string; title: string }>();
  const [removeOpen, setRemoveOpen] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // The cards restored or deleted from here: once they leave, the focus
  // goes to the card after them (or before, or the search, or the title).
  const sent = useRef(new Set<string>());
  const ids = shown.map(({ card }) => card.id).join(' ');
  const before = useRef(ids);
  const next = useRef<string | null>(null);
  // Whether the card being deleted has left (else the confirmation gives
  // the focus back to its Delete button).
  const gone = useRef(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  // Bumped as a deletion is confirmed: a card already gone (another
  // reload) closes its confirmation then.
  const [confirmed, setConfirmed] = useState(0);

  const target = (): HTMLElement | null => {
    const id = next.current;
    const row = id
      ? list.current?.querySelector<HTMLElement>(`[data-archived-card="${id}"]`)
      : null;
    return (
      row ??
      searchField.current ??
      list.current
        ?.closest('[role="dialog"]')
        ?.querySelector<HTMLElement>('[data-archives-title]') ??
      null
    );
  };

  useEffect(() => {
    const previous = before.current.split(' ').filter(Boolean);
    const now = new Set(ids.split(' ').filter(Boolean));
    before.current = ids;
    for (const id of sent.current) {
      if (now.has(id)) continue;
      sent.current.delete(id);
      const index = previous.indexOf(id);
      next.current =
        previous.slice(index + 1).find((other) => now.has(other)) ??
        previous
          .slice(0, Math.max(index, 0))
          .reverse()
          .find((other) => now.has(other)) ??
        null;
      if (removing?.id === id) {
        // The confirmation closes, and gives the focus (returnFocus).
        gone.current = true;
        setRemoveOpen(false);
      } else if (focusLost(list.current)) {
        target()?.focus();
      }
    }
  }, [ids, removing, confirmed]);

  const restore = (id: string) => {
    if (!pending.start(id)) return;
    sent.current.add(id);
    change
      .mutateAsync({ id, archived: false })
      .then(
        () => clear('cardRestore'),
        (reason: unknown) => {
          if (isTechnicalError(reason)) {
            sent.current.delete(id);
            fail('cardRestore', () => restore(id));
          }
        },
      )
      .finally(() => pending.end(id));
  };

  return (
    <>
      {!empty && (
        <div
          className="border-b border-line px-6 pb-4"
          data-own-escape={query ? '' : undefined}
        >
          <SearchField
            ref={searchField}
            label={t('search')}
            clearLabel={t('clearSearch')}
            value={query}
            onValueChange={setQuery}
          />
        </div>
      )}
      <ul
        ref={list}
        className="relative m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto bg-column px-6 pt-4 pb-6"
      >
        {empty ? (
          <Empty
            icon={<Archive aria-hidden strokeWidth={1.75} />}
            title={t('emptyTitle')}
            text={t('emptyText')}
          />
        ) : shown.length === 0 ? (
          <Empty
            icon={<Search aria-hidden strokeWidth={1.75} />}
            title={t('noResultTitle')}
            text={t('noResultText', { query: query.trim() })}
          />
        ) : (
          shown.map((archived) => (
            <ArchivedRow
              key={archived.card.id}
              archived={archived}
              query={query}
              restoring={pending.has(archived.card.id)}
              onOpen={() => onOpenCard(archived.card.id)}
              onRestore={() => restore(archived.card.id)}
              onDelete={(button) => {
                gone.current = false;
                opener.current = button;
                setRemoving(archived.card);
                setRemoveOpen(true);
              }}
            />
          ))
        )}
      </ul>
      {removing && (
        <DeleteCardDialog
          boardId={board.id}
          card={{ ...removing, archived: true }}
          open={removeOpen}
          onOpenChange={setRemoveOpen}
          onLeaving={() => {
            const id = removing.id;
            sent.current.add(id);
            setConfirmed((count) => count + 1);
            return () => sent.current.delete(id);
          }}
          returnFocus={() => (gone.current ? target() : opener.current)}
        />
      )}
    </>
  );
}

/**
 * Whether the focus has nowhere to be (it was on the row that left) or is
 * on the archives themselves: else the user went on elsewhere meanwhile.
 */
function focusLost(list: HTMLElement | null): boolean {
  const active = document.activeElement;
  return (
    !active ||
    active === document.body ||
    !active.isConnected ||
    active === list?.closest('[role="dialog"]')
  );
}

function ArchivedRow({
  archived: { card, list },
  query,
  restoring,
  onOpen,
  onRestore,
  onDelete,
}: {
  archived: ArchivedCard;
  query: string;
  restoring: boolean;
  onOpen: () => void;
  onRestore: () => void;
  onDelete: (button: HTMLButtonElement) => void;
}) {
  const t = useTranslations('Archives');
  const tb = useTranslations('Board');
  const titleId = useId();
  const colour = {
    '--list-color': `var(--list-${colorHue(list.color)})`,
  } as CSSProperties;
  return (
    // The whole row opens the card (its title's click area covers it, a
    // card's lift on hover), except its two buttons, set above.
    <li className="relative flex flex-col gap-2 rounded-md border border-edge bg-card p-3 card-relief has-[[data-row-action]:hover]:transform-none has-[[data-row-action]:active]:transform-none">
      <button
        type="button"
        id={titleId}
        data-archived-card={card.id}
        onClick={onOpen}
        className="cursor-pointer self-start border-0 bg-transparent p-0 text-left text-sm/5 font-semibold text-ink wrap-anywhere outline-hidden after:absolute after:inset-0 after:rounded-md after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand"
      >
        <Highlighted text={card.title} query={query} />
      </button>
      <DescriptionMatch description={card.description} query={query} />
      <span className="flex flex-wrap items-center gap-2 text-xs/4 text-ink-muted">
        {card.priority !== null && (
          <Badge tone={PRIORITY_TONES[card.priority]}>
            {tb(`priority${card.priority}`)}
          </Badge>
        )}
        <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
          <span aria-hidden style={colour} className="list-slab" />
          {list.title}
        </span>
      </span>
      <span className="flex gap-2 border-t border-line pt-2">
        <Button
          size="sm"
          aria-describedby={titleId}
          data-row-action=""
          className="relative z-10"
          busy={restoring}
          onClick={onRestore}
        >
          <ArchiveRestore aria-hidden strokeWidth={1.75} />
          {t('restore')}
        </Button>
        <Button
          size="sm"
          variant="danger"
          aria-describedby={titleId}
          data-row-action=""
          className="relative z-10"
          onClick={(event) => onDelete(event.currentTarget)}
        >
          <Trash2 aria-hidden strokeWidth={1.75} />
          {t('delete')}
        </Button>
      </span>
    </li>
  );
}

function Empty({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <li className="my-auto flex flex-col items-center gap-2 px-4 py-8 text-center wrap-anywhere text-sm/[22px] text-ink-muted [&>svg]:size-8 [&>svg]:text-line-strong">
      {icon}
      <strong className="text-base/[22px] text-ink">{title}</strong>
      {text}
    </li>
  );
}
