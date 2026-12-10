'use client';

import type { BoardDetail, Card } from '@kanbase/shared';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { SearchField } from '../../components/ui/search-field';
import { isTechnicalError } from '../../lib/api-errors';
import { colorHue } from '../../lib/colors';
import { matches } from '../../lib/fold';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useNotice } from '../../lib/use-notice';
import { useBoards } from '../boards/queries';
import { useBoard, useMoveCardToBoard, useUpdateCard } from '../board/queries';
import { selectClass } from './select-class';

type Step = 'lists' | 'boards' | { boardId: string };
type PickedList = { id: string; title: string; color: BoardDetail['color'] };

/** A list's slab, in its colour. */
function Slab({ color }: { color: PickedList['color'] }) {
  const style = {
    '--list-color': `var(--list-${colorHue(color)})`,
  } as CSSProperties;
  return <span aria-hidden style={style} className="list-slab" />;
}

const back = 'font-semibold';
const icon = 'text-ink-muted';

/**
 * The card's list (design system Menu, kb-select), in three steps of the
 * same menu so it stays short with many boards: this board's lists, then
 * « Autre tableau… » (a search and the other boards, newest first), then
 * that board's lists. A list moves the card to its bottom. A move to
 * another board calls `onLeaving` first (the card will leave this board,
 * its modal with it) and says where it went.
 */
export function ListPicker({
  board,
  card,
  onLeaving,
}: {
  board: BoardDetail;
  card: Card;
  onLeaving: () => () => void;
}) {
  const t = useTranslations('Card');
  const tn = useTranslations('Notices');
  const update = useUpdateCard(board.id);
  const moveAway = useMoveCardToBoard(board.id);
  const { fail, clear } = useFailureToast();
  const notice = useNotice();
  const [step, setStep] = useState<Step>('lists');
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const labelId = useId();
  const valueId = useId();
  const current = board.lists.find((list) => list.id === card.listId);
  // Keyboard focus follows the step.
  const stepped = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const firstLine = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!stepped.current) return;
    stepped.current = false;
    if (step === 'boards') search.current?.focus();
    else firstLine.current?.focus();
  }, [step]);

  const go = (next: Step) => (event?: Event) => {
    event?.preventDefault();
    stepped.current = true;
    if (next === 'boards' && step === 'lists') setQuery('');
    setStep(next);
  };

  const move = (listId: string) => {
    if (listId === card.listId) return;
    setSending(true);
    update
      .mutateAsync({ id: card.id, listId })
      .then(
        () => clear('cardMove'),
        (reason: unknown) => {
          if (isTechnicalError(reason)) fail('cardMove', () => move(listId));
        },
      )
      .finally(() => setSending(false));
  };

  const moveTo = (target: { id: string; title: string }, list: PickedList) => {
    const stay = onLeaving();
    setSending(true);
    moveAway
      .mutateAsync({ id: card.id, listId: list.id, toBoardId: target.id })
      .then(
        () => {
          clear('cardMove');
          notice(tn('cardMoved', { board: target.title, list: list.title }));
        },
        (reason: unknown) => {
          stay();
          if (isTechnicalError(reason))
            fail('cardMove', () => moveTo(target, list));
        },
      )
      .finally(() => setSending(false));
  };

  // Backspace (out of the search) or left arrow: the step before.
  const onKeyDown = (event: KeyboardEvent) => {
    if (step === 'lists') return;
    const inSearch = event.target instanceof HTMLInputElement;
    if (
      (event.key === 'ArrowLeft' && !inSearch) ||
      (event.key === 'Backspace' && !inSearch)
    ) {
      event.preventDefault();
      go(step === 'boards' ? 'lists' : 'boards')();
    }
  };

  return (
    <div>
      <span
        id={labelId}
        className="mb-1.5 block text-xs font-semibold text-ink-muted"
      >
        {t('list')}
      </span>
      <DropdownMenu onOpenChange={(open) => open || setStep('lists')}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={sending}
            aria-labelledby={`${labelId} ${valueId}`}
            className={selectClass}
          >
            <span
              id={valueId}
              className="flex min-w-0 flex-1 items-center gap-2"
            >
              {current && <Slab color={current.color} />}
              <span className="truncate">{current?.title}</span>
            </span>
            <ChevronDown
              aria-hidden
              strokeWidth={1.75}
              className={`size-4 ${icon}`}
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-(--radix-dropdown-menu-trigger-width) min-w-60"
          onKeyDown={onKeyDown}
        >
          {step === 'lists' ? (
            <>
              <DropdownMenuRadioGroup value={card.listId} onValueChange={move}>
                {board.lists.map((list) => (
                  <DropdownMenuRadioItem key={list.id} value={list.id}>
                    <Slab color={list.color} />
                    <span className="truncate">{list.title}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem ref={firstLine} onSelect={go('boards')}>
                <span className="flex-1">{t('otherBoard')}</span>
                <ChevronRight aria-hidden strokeWidth={1.75} className={icon} />
              </DropdownMenuItem>
            </>
          ) : step === 'boards' ? (
            <OtherBoards
              currentId={board.id}
              query={query}
              onQuery={setQuery}
              search={search}
              onBack={go('lists')}
              onPick={(id) => go({ boardId: id })()}
            />
          ) : (
            <BoardLists
              boardId={step.boardId}
              backRef={firstLine}
              onBack={go('boards')}
              onPick={moveTo}
            />
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Step 2: a search, then the other boards, newest first. */
function OtherBoards({
  currentId,
  query,
  onQuery,
  search,
  onBack,
  onPick,
}: {
  currentId: string;
  query: string;
  onQuery: (query: string) => void;
  search: React.RefObject<HTMLInputElement | null>;
  onBack: (event?: Event) => void;
  onPick: (id: string) => void;
}) {
  const t = useTranslations('Card');
  const tb = useTranslations('Boards');
  const { data: boards } = useBoards();
  const shown = (boards ?? []).filter(
    (other) => other.id !== currentId && matches(query, other.title),
  );
  return (
    <>
      <DropdownMenuItem onSelect={onBack} className={back}>
        <ChevronLeft aria-hidden strokeWidth={1.75} />
        <span className="sr-only">{t('backToLists')}</span>
        <span aria-hidden>{t('otherBoardTitle')}</span>
      </DropdownMenuItem>
      <DropdownMenuSeparator className="mt-0" />
      <SearchField
        ref={search}
        label={t('searchBoard')}
        clearLabel={tb('clearSearch')}
        value={query}
        onValueChange={onQuery}
        // Typing stays in the field: the menu would jump to an item.
        onKeyDown={(event) => {
          if (event.key.length === 1 || event.key === 'Backspace')
            event.stopPropagation();
        }}
        className="my-1 h-8"
      />
      <div className="flex max-h-50 flex-col gap-0.5 overflow-y-auto">
        {shown.map((other) => (
          <DropdownMenuItem
            key={other.id}
            onSelect={(event) => {
              event.preventDefault();
              onPick(other.id);
            }}
          >
            <span className="flex-1 truncate">{other.title}</span>
            <ChevronRight aria-hidden strokeWidth={1.75} className={icon} />
          </DropdownMenuItem>
        ))}
      </div>
    </>
  );
}

/** Step 3: another board's lists. */
function BoardLists({
  boardId,
  backRef,
  onBack,
  onPick,
}: {
  boardId: string;
  backRef: React.RefObject<HTMLDivElement | null>;
  onBack: (event?: Event) => void;
  onPick: (board: { id: string; title: string }, list: PickedList) => void;
}) {
  const t = useTranslations('Card');
  const target = useBoard(boardId);
  return (
    <>
      <DropdownMenuItem ref={backRef} onSelect={onBack} className={back}>
        <ChevronLeft aria-hidden strokeWidth={1.75} />
        <span className="sr-only">{t('backToBoards')}</span>
        <span aria-hidden className="truncate">
          {target.data?.title}
        </span>
      </DropdownMenuItem>
      <DropdownMenuSeparator className="mt-0" />
      {target.data ? (
        target.data.lists.map((list) => (
          <DropdownMenuItem
            key={list.id}
            onSelect={() => onPick(target.data, list)}
          >
            <Slab color={list.color} />
            <span className="flex-1 truncate">{list.title}</span>
          </DropdownMenuItem>
        ))
      ) : target.isError ? (
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void target.refetch();
          }}
        >
          {t('listsRetry')}
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem disabled>{t('loading')}</DropdownMenuItem>
      )}
    </>
  );
}
