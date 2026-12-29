'use client';

import { Archive } from 'lucide-react';
import type { BoardDetail, Color } from '@kanbase/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import { Button } from '../../components/ui/button';
import { Count } from '../../components/ui/count';
import { SearchField } from '../../components/ui/search-field';
import { ApiError } from '../../lib/api';
import { isTechnicalError } from '../../lib/api-errors';
import { useCollapsed } from '../../lib/use-collapsed';
import { useFailureToast } from '../../lib/use-failure-toast';
import { RequestAlert } from '../auth/form-errors';
import { useMe } from '../auth/session';
import { BoardActionsMenu } from '../boards/board-actions-menu';
import { DeleteBoardDialog } from '../boards/delete-board-dialog';
import { EditBoardDialog } from '../boards/edit-board-dialog';
import { BoardDescription, NoBoardDescription } from './board-description';
import { BoardDnd } from './board-dnd';
import { BoardPeople, CardQuery } from './board-card-item';
import { BoardError } from './board-error';
import { NO_FILTER, NOBODY, visibleCards } from './card-filter';
import { FilterMenu } from './filter-menu';
import { ListActionsMenu } from './list-actions-menu';
import { ListColumn } from './list-column';
import { NewListColumn } from './new-list-column';
import { movedPosition } from './position';
import {
  hasCards,
  isMissingBoard,
  useBoard,
  useChangeList,
  useDeleteList,
  useMoveList,
} from './queries';
import { isShared } from '../boards/board-list';
import { BOARDS_KEY, boardKey } from '../boards/queries';
import { DeleteListDialog, type DeletedList } from './delete-list-dialog';
import { RenameListDialog } from './rename-list-dialog';
import { useBoardWatch } from './use-board-watch';
import { ArchivesDrawer } from '../archives/archives-drawer';
import { archivedCards } from '../archives/archived-cards';
import { CardModal } from '../card/card-modal';
import { findCard } from '../card/find-card';
import { LeaveBoardDialog } from '../sharing/leave-board-dialog';
import { ShareButton, ShareDialog } from '../sharing/share-dialog';
import { useOpenCard } from '../card/use-open-card';
import { useNotice } from '../../lib/use-notice';

/**
 * After a card's modal, the focus goes back to the card, or to its list's
 * "Add a card" when the card is no longer shown (filtered out,
 * archived, moved or deleted).
 */
function focusCard(cardId: string, listId: string) {
  const target =
    document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`) ??
    document.querySelector<HTMLElement>(`[data-add-card="${listId}"]`);
  target?.focus();
}

/**
 * After a card's modal opened from the archives, the focus goes back to
 * the card there, or to the archives' title when it has left them.
 */
function focusArchived(cardId: string) {
  const target =
    document.querySelector<HTMLElement>(`[data-archived-card="${cardId}"]`) ??
    document.querySelector<HTMLElement>('[data-archives-title]');
  target?.focus();
}

/**
 * A board's page: its title, "…" menu (Edit…, Delete or Leave) and
 * description (plain text, edited in "Edit…" only), the card filter
 * (text, priorities, people; not kept), then its lists as columns, where cards and
 * lists are added in place (one field open at a time). A card opens in a
 * modal at its own address (`?card=<id>`).
 */
export function BoardPage({ id }: { id: string }) {
  const t = useTranslations('Board');
  const router = useRouter();
  const { data: user, error: meError } = useMe();
  const board = useBoard(id);
  // Deleted or left from here: the page is about to go.
  const [gone, setGone] = useState(false);
  // Deleted by someone else, or no longer shared with this user.
  const missing = isMissingBoard(board.error) && !gone;
  useBoardWatch(board.data, { paused: gone || missing });
  const { cardId, open: openCard, close: closeCard } = useOpenCard();
  const notice = useNotice();
  const tn = useTranslations('Notices');
  // The card the modal itself deleted or sent to another board: no
  // "This card no longer exists." when it disappears.
  const leaving = useRef<string | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  // The card open, as last seen on the board. If someone else takes it away
  // while its description is being written, the modal stays, so that the text
  // can be saved (the card may only be on another board) or copied.
  const found = cardId && board.data ? findCard(board.data, cardId) : null;
  const [lastFound, setLastFound] = useState(found);
  if (found && found.card !== lastFound?.card) setLastFound(found);
  const [writing, setWriting] = useState<string | null>(null);
  const opened =
    found ??
    (cardId && cardId === writing && cardId !== left ? lastFound : null);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] =
    useState<ComponentProps<typeof FilterMenu>['value']>(NO_FILTER);
  // The one field open on the board: 'list', or the id of a list.
  const [composing, setComposing] = useState<string | null>(null);
  // Cards added under the current filter: shown until it changes.
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  // Lists collapsed in this browser; then the list whose toggle (the strip,
  // or its header's button) takes the focus.
  const listIds = useMemo(
    () => board.data?.lists.map((list) => list.id) ?? [],
    [board.data],
  );
  const collapsedLists = useCollapsed(`kanbase-collapsed-lists:${id}`, listIds);
  const [toggled, setToggled] = useState<{ listId: string } | null>(null);
  useEffect(() => {
    if (!toggled) return;
    const toggle = document.querySelector<HTMLElement>(
      `[data-list-toggle="${toggled.listId}"]`,
    );
    toggle?.focus();
    // The board keeps its scroll as the list narrows or widens: on a phone
    // the list could slip out of sight, half shown (focus would not scroll).
    toggle?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [toggled]);
  const toggleCollapsed = (listId: string) => {
    if (composing === listId) setComposing(null);
    collapsedLists.toggle(listId);
    setToggled({ listId });
  };
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const [archivesOpen, setArchivesOpen] = useState(false);
  const archivesButton = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState(false);
  // The list whose "Rename…" dialog is open (kept while it fades out).
  const [renaming, setRenaming] = useState<{ id: string; title: string }>();
  const [renameOpen, setRenameOpen] = useState(false);
  const changeList = useChangeList(id);
  const moveList = useMoveList(id);
  const { fail, clear } = useFailureToast();
  // A move on its way (no other until it is saved), then the new place it
  // announces, as it was then: others' changes must not have it read again.
  const [moving, setMoving] = useState(false);
  const [movedTo, setMovedTo] = useState('');
  // The list whose deletion is being confirmed (kept while it fades out).
  const [removing, setRemoving] = useState<DeletedList>();
  const [removeOpen, setRemoveOpen] = useState(false);
  // For an answer that comes late: is a deletion being confirmed by now?
  const confirming = useRef(false);
  useEffect(() => {
    confirming.current = removeOpen;
  }, [removeOpen]);
  const deleteList = useDeleteList(id);
  const opener = useRef<HTMLButtonElement | null>(null);
  // Where the focus goes when the button that opened a dialog is gone
  // (its list deleted).
  const addListButton = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  // Set as a move starts, so a Retry cannot send a second one meanwhile.
  const movingNow = useRef(false);

  // The sidebar lists it no longer.
  useEffect(() => {
    if (missing)
      void queryClient.invalidateQueries({ queryKey: BOARDS_KEY, exact: true });
  }, [missing, queryClient]);

  // A list deleted from its menu takes the focused button with it: the
  // focus goes to "Add a list" rather than to the page's top. Not when
  // someone else deletes one: nothing here asked for it.
  const deletedHere = useRef<string | null>(null);
  const shownLists = board.data?.lists;
  useEffect(() => {
    const id = deletedHere.current;
    if (!id || shownLists?.some((list) => list.id === id)) return;
    // Once, as the list goes: later changes have nothing to do with it.
    deletedHere.current = null;
    const focused = document.activeElement;
    if (!opener.current?.isConnected && (!focused || focused === document.body))
      addListButton.current?.focus();
  }, [shownLists]);

  // The tab's title comes from the page's metadata (server side, a single
  // <title>): renew it when the board is renamed.
  const title = board.data?.title;
  const shownTitle = useRef(title);
  useEffect(() => {
    if (title === undefined) return;
    if (shownTitle.current !== undefined && shownTitle.current !== title) {
      router.refresh();
    }
    shownTitle.current = title;
  }, [title, router]);

  // A card in the address that is not on the board (deleted, another
  // board's, garbage, or deleted elsewhere while open): the board stays,
  // the address is cleaned. Not on a board from the cache being loaded
  // again: the card may be newer than it.
  const loaded = board.isFetching ? undefined : board.data;
  useEffect(() => {
    if (!loaded || !cardId || opened) return;
    if (leaving.current !== cardId) notice(tn('cardMissing'));
    leaving.current = null;
    closeCard();
  }, [loaded, cardId, opened, closeCard, notice, tn]);

  if (!user) {
    // A 401 is on its way to the sign-in page (providers.tsx): show nothing.
    const lost = meError instanceof ApiError && meError.status === 401;
    return (
      <main aria-busy={!meError} className="min-h-screen bg-dots p-6">
        {meError && !lost && <RequestAlert error={meError} />}
      </main>
    );
  }

  const data = missing ? undefined : board.data;
  if (!data) {
    // No network: say so at once, not after the retries (they go on, and a
    // paused query loads by itself once the browser is back online).
    const failure =
      board.error ??
      (board.isPaused
        ? new TypeError('offline')
        : board.failureReason instanceof TypeError
          ? board.failureReason
          : null);
    return (
      <div className="flex flex-1 flex-col">
        {failure ? (
          <BoardError
            error={failure}
            lostTitle={board.data?.title}
            onRetry={() => void board.refetch()}
            retrying={board.isFetching}
          />
        ) : (
          <main aria-busy className="flex-1 bg-dots" />
        )}
      </div>
    );
  }

  const lists = data.lists;
  const move = (listId: string, direction: -1 | 1) => {
    // The board as it is now (a Retry comes later: it may have changed).
    const current =
      queryClient.getQueryData<BoardDetail>(boardKey(id))?.lists ?? lists;
    const index = current.findIndex((list) => list.id === listId);
    if (index < 0 || movingNow.current) return;
    movingNow.current = true;
    setMoving(true);
    moveList
      .mutateAsync({
        id: listId,
        position: movedPosition(current, index, direction),
      })
      .then(
        () => {
          clear('listMove');
          const after =
            queryClient.getQueryData<BoardDetail>(boardKey(id))?.lists ?? [];
          const place = after.findIndex((list) => list.id === listId);
          if (place >= 0)
            setMovedTo(
              t('listMoved', {
                title: after[place]!.title,
                position: place + 1,
                total: after.length,
              }),
            );
        },
        () => fail('listMove', () => move(listId, direction)),
      )
      .finally(() => {
        movingNow.current = false;
        setMoving(false);
      });
  };
  // Shown at once; quick changes are sent one after the other.
  const recolor = (listId: string, color: Color) => {
    const current = queryClient
      .getQueryData<BoardDetail>(boardKey(id))
      ?.lists.find((list) => list.id === listId);
    if (!current || current.color === color) return;
    changeList.mutateAsync({ id: listId, color }).then(
      () => clear('listColor'),
      (reason: unknown) => {
        // A list deleted meanwhile: the board reloads without it.
        if (isTechnicalError(reason))
          fail('listColor', () => recolor(listId, color));
        else clear('listColor');
      },
    );
  };
  const setDone = (listId: string, done: boolean) => {
    const current = queryClient
      .getQueryData<BoardDetail>(boardKey(id))
      ?.lists.find((list) => list.id === listId);
    if (!current || (current.done ?? false) === done) return;
    changeList.mutateAsync({ id: listId, done }).then(
      () => clear('listStatus'),
      (reason: unknown) => {
        if (isTechnicalError(reason))
          fail('listStatus', () => setDone(listId, done));
        else clear('listStatus');
      },
    );
  };
  // An empty list goes at once; one with cards asks first. Returns
  // whether a dialog opened (it takes the focus from the menu).
  const remove = (list: DeletedList, button: HTMLButtonElement) => {
    opener.current = button;
    if (list.cards.length > 0) {
      setRemoving(list);
      setRemoveOpen(true);
      return true;
    }
    const send = () => {
      deletedHere.current = list.id;
      return deleteList.mutateAsync({ id: list.id, onlyIfEmpty: true }).then(
        () => clear('listDelete'),
        (reason: unknown) => {
          deletedHere.current = null;
          const current = queryClient
            .getQueryData<BoardDetail>(boardKey(id))
            ?.lists.find(({ id: listId }) => listId === list.id);
          // Cards were added elsewhere: ask, now that the page shows them.
          // Never in place of another list's question, under the cursor.
          if (
            hasCards(reason) &&
            current?.cards.length &&
            !confirming.current
          ) {
            clear('listDelete');
            setRemoving(current);
            setRemoveOpen(true);
          } else fail('listDelete', () => void send());
        },
      );
    };
    void send();
    return false;
  };

  const goToBoards = () => {
    setGone(true);
    router.replace('/boards');
  };

  const members = isShared(data) ? (data.members ?? []) : [];
  // Without those who left the board since: their button is gone.
  const people = new Set(
    [...chosen.people].filter(
      (id) =>
        members.some((member) => member.id === id) ||
        (id === NOBODY && members.length > 0),
    ),
  );
  const filter = { query, priorities: chosen.priorities, people };
  const archived = archivedCards(data, '').length;
  const returnFocus = () =>
    opener.current?.isConnected ? opener.current : addListButton.current;

  return (
    // The header follows the window (xl: 1280 px, a 1024 px page beside the
    // open sidebar), not the page: collapsing the sidebar leaves it as it is.
    <div className="flex flex-1 flex-col">
      {/* The title has its line, with the people on the board at its end. From
          a 1280 px window the filters sit beside the description; narrower,
          they come under it. */}
      <div className="grid gap-y-1.5 border-b border-line bg-paper px-6 py-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-x-4">
        <div className="flex min-w-0 items-center gap-1 xl:col-span-2">
          <h1 className="m-0 min-w-0 text-2xl/[30px] font-extrabold tracking-tight wrap-anywhere">
            {data.title}
          </h1>
          <BoardActionsMenu
            title={data.title}
            role={data.role}
            size="md"
            onEdit={(button) => {
              opener.current = button;
              setEditing(true);
            }}
            onRemove={(button) => {
              opener.current = button;
              setDeleting(true);
            }}
          />
          <ShareButton
            ref={shareButton}
            board={data}
            onOpen={() => setSharing(true)}
          />
        </div>
        {data.description ? (
          <BoardDescription key={id} text={data.description} />
        ) : (
          <NoBoardDescription />
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-3 xl:col-start-2 xl:row-start-2 xl:self-start">
          <SearchField
            label={t('searchCards')}
            clearLabel={t('clearSearch')}
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              setAdded(new Set());
            }}
            className="w-60 @max-[40rem]:w-full"
          />
          <FilterMenu
            members={members}
            userId={user.id}
            value={filter}
            onValueChange={(value) => {
              setChosen(value);
              setAdded(new Set());
            }}
          />
          <Button
            ref={archivesButton}
            aria-haspopup="dialog"
            onClick={() => setArchivesOpen(true)}
          >
            <Archive aria-hidden strokeWidth={1.75} />
            {t('archives')}
            {archived > 0 && (
              <>
                {' '}
                <Count>{archived}</Count>
              </>
            )}
          </Button>
        </div>
      </div>
      {/* relative: the screen-reader texts (absolute) scroll with the lists
          instead of widening the page. */}
      {/* basis-0: as tall as the window leaves, not as the longest list, whose
          cards scroll. */}
      <main className="relative flex min-h-96 grow basis-0 items-start gap-4 overflow-x-auto bg-dots px-6 pt-6 pb-8">
        <output aria-live="polite" className="sr-only">
          {movedTo}
        </output>
        <BoardPeople value={members}>
          <CardQuery value={query}>
            <BoardDnd
              boardId={id}
              lists={lists}
              // A collapsed list shows no card: one dropped on it goes last.
              shown={(list) =>
                collapsedLists.isCollapsed(list.id)
                  ? []
                  : visibleCards(list.cards, filter, added)
              }
              collapsedCount={(list) =>
                collapsedLists.isCollapsed(list.id)
                  ? visibleCards(list.cards, filter, added).length
                  : null
              }
            >
              {(columns) =>
                columns.map(({ list, cards }, index) => (
                  <ListColumn
                    key={list.id}
                    boardId={id}
                    list={list}
                    cards={cards}
                    collapsed={collapsedLists.isCollapsed(list.id)}
                    count={visibleCards(list.cards, filter, added).length}
                    onToggleCollapsed={() => toggleCollapsed(list.id)}
                    composing={composing === list.id}
                    onCompose={() => setComposing(list.id)}
                    onCloseComposer={() => setComposing(null)}
                    onCardAdded={(card) =>
                      setAdded((current) => new Set(current).add(card.id))
                    }
                    cardHref={(card) => `/boards/${id}?card=${card}`}
                    onOpenCard={openCard}
                    actions={
                      <ListActionsMenu
                        title={list.title}
                        color={list.color}
                        done={list.done ?? false}
                        index={index}
                        first={index === 0}
                        last={index === lists.length - 1}
                        moving={moving}
                        onColor={(color) => recolor(list.id, color)}
                        onDone={(done) => setDone(list.id, done)}
                        onRename={(button) => {
                          opener.current = button;
                          setRenaming(list);
                          setRenameOpen(true);
                        }}
                        onMove={(direction) => move(list.id, direction)}
                        onDelete={(button) => remove(list, button)}
                      />
                    }
                  />
                ))
              }
            </BoardDnd>
          </CardQuery>
        </BoardPeople>
        <NewListColumn
          buttonRef={addListButton}
          boardId={id}
          composing={composing === 'list'}
          onCompose={() => setComposing('list')}
          onCloseComposer={() => setComposing(null)}
        />
      </main>
      <ArchivesDrawer
        board={data}
        open={archivesOpen}
        onOpenChange={setArchivesOpen}
        onOpenCard={openCard}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          archivesButton.current?.focus();
        }}
      />
      <EditBoardDialog
        board={data}
        open={editing}
        onOpenChange={setEditing}
        returnFocus={returnFocus}
      />
      {renaming && (
        <RenameListDialog
          boardId={id}
          list={renaming}
          open={renameOpen}
          onOpenChange={setRenameOpen}
          returnFocus={returnFocus}
        />
      )}
      {removing && (
        <DeleteListDialog
          boardId={id}
          list={removing}
          open={removeOpen}
          onOpenChange={setRemoveOpen}
          returnFocus={returnFocus}
        />
      )}
      {opened && (
        <CardModal
          board={data}
          card={opened.card}
          list={opened.list}
          onClose={closeCard}
          onLeaving={() => {
            const id = opened.card.id;
            leaving.current = id;
            setLeft(id);
            return () => {
              setLeft((now) => (now === id ? null : now));
              if (leaving.current === id) leaving.current = null;
            };
          }}
          onWriting={setWriting}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (archivesOpen) focusArchived(opened.card.id);
            else focusCard(opened.card.id, opened.list.id);
          }}
        />
      )}
      <ShareDialog
        board={data}
        user={user}
        open={sharing}
        onOpenChange={setSharing}
        returnFocus={() => shareButton.current}
        onLeft={goToBoards}
      />
      {data.role === 'EDITOR' ? (
        <LeaveBoardDialog
          board={data}
          userId={user.id}
          open={deleting}
          onOpenChange={setDeleting}
          returnFocus={returnFocus}
          onLeft={goToBoards}
        />
      ) : (
        <DeleteBoardDialog
          board={data}
          open={deleting}
          onOpenChange={setDeleting}
          returnFocus={returnFocus}
          onDeleted={goToBoards}
        />
      )}
    </div>
  );
}
