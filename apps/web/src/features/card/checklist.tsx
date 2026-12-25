'use client';

import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ChecklistItem } from '@kanbase/shared';
import { Check, GripVertical, ListChecks, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../components/ui/button';
import { fieldBoxVariants } from '../../components/ui/text-field';
import { isTechnicalError } from '../../lib/api-errors';
import { focusStayed } from '../../lib/focus';
import { useFailureToast } from '../../lib/use-failure-toast';
import { cn } from '../../lib/utils';
import { motion } from '../board/drag-motion';
import { InlineComposer } from '../board/inline-composer';
import { droppedPosition } from '../board/position';
import {
  useCreateChecklistItem,
  useDeleteChecklistItem,
  useMoveChecklistItem,
  useToggleChecklistItem,
  useUpdateChecklistItem,
} from '../board/queries';
import { CardSection } from './card-section';
import type { BoardCard } from './find-card';

export const ITEM_MAX = 500;

/**
 * The card's checklist (design system Checklist): how many are done, the
 * items, then "Add an item". A box answers the click at once; a
 * text is renamed in place; Delete takes an item away at once. An item is
 * moved by its handle: dragged, or Alt + Up / Down from the keyboard (its
 * new place is announced); the move shows at once.
 */
export function Checklist({
  boardId,
  card,
}: {
  boardId: string;
  card: BoardCard;
}) {
  const t = useTranslations('Card');
  const titleId = useId();
  const create = useCreateChecklistItem(boardId);
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  // A count of requests: each new one runs the effect again.
  const [refocusAdd, setRefocusAdd] = useState(0);
  const move = useMoveChecklistItem(boardId);
  const { fail, clear } = useFailureToast();
  // The items as moved, shown until the board changes (and shows it); a
  // next move starts from them.
  const [dropped, setDropped] = useState<{
    on: ChecklistItem[];
    items: ChecklistItem[];
  } | null>(null);
  // An item being dragged: Escape then cancels the drag only (the modal
  // stays open; it reads `data-dragging`).
  const [dragging, setDragging] = useState(false);
  // The item last moved: its handle is refocused, its new place announced
  // (as it was then: others' changes must not have it read again).
  const [moved, setMoved] = useState<{ id: string; place: string } | null>(
    null,
  );
  const done = card.checklist.filter((item) => item.done).length;
  const total = card.checklist.length;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Only the handle starts a drag, and it never scrolls the page
    // (touch-none): a finger drags it at once, without a long press.
    useSensor(TouchSensor, { activationConstraint: { distance: 5 } }),
  );

  const items = dropped?.on === card.checklist ? dropped.items : card.checklist;

  const send = (variables: { id: string; position: number }) =>
    void move.mutateAsync(variables).then(
      () => clear('checklistMove'),
      (reason: unknown) => {
        if (isTechnicalError(reason))
          fail('checklistMove', () => send(variables));
        else clear('checklistMove');
      },
    );
  const moveTo = (id: string, toIndex: number) => {
    const position = droppedPosition(items, id, toIndex);
    const item = items.find((item) => item.id === id);
    if (position === null || !item) return;
    setDropped({
      on: card.checklist,
      items: items
        .filter((other) => other.id !== id)
        .toSpliced(toIndex, 0, { ...item, position }),
    });
    setMoved({
      id,
      place: t('itemMoved', { text: item.text, position: toIndex + 1, total }),
    });
    send({ id, position });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(false);
    if (!over) return;
    const toIndex = items.findIndex((item) => item.id === over.id);
    if (toIndex >= 0) moveTo(String(active.id), toIndex);
  };

  useEffect(() => {
    if (refocusAdd) addButton.current?.focus();
  }, [refocusAdd]);

  return (
    <CardSection
      icon={ListChecks}
      title={t('checklist')}
      titleId={titleId}
      aside={
        total > 0 && (
          <span className="text-[13px]/[18px] font-semibold text-ink-muted tabular-nums">
            <span aria-hidden>
              {done}/{total}
            </span>
            <span className="sr-only">
              {t('checklistCount', { done, total })}
            </span>
          </span>
        )
      }
    >
      {total > 0 && (
        // relative: the screen-reader text scrolls with the modal.
        <div className="relative" data-dragging={dragging ? '' : undefined}>
          <output aria-live="polite" className="sr-only">
            {moved?.place}
          </output>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={() => setDragging(true)}
            onDragEnd={onDragEnd}
            onDragCancel={() => setDragging(false)}
          >
            <SortableContext
              items={items.map((item) => item.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {items.map((item, index) => (
                  <ChecklistRow
                    key={item.id}
                    boardId={boardId}
                    item={item}
                    moved={moved?.id === item.id ? moved : null}
                    onMove={(direction) => {
                      const to = index + direction;
                      if (to >= 0 && to < items.length) moveTo(item.id, to);
                    }}
                    onDeleted={() => setRefocusAdd((n) => n + 1)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      )}
      {adding ? (
        // Escape here closes the field, not the modal.
        <div data-own-escape="">
          <InlineComposer
            label={t('newItem')}
            submitLabel={t('add')}
            maxLength={ITEM_MAX}
            failure="checklistAdd"
            add={(text) => create.mutateAsync({ cardId: card.id, text })}
            onClose={(refocus) => {
              setAdding(false);
              if (refocus) setRefocusAdd((n) => n + 1);
            }}
          />
        </div>
      ) : (
        <Button
          ref={addButton}
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden strokeWidth={1.75} />
          {t('addItem')}
        </Button>
      )}
    </CardSection>
  );
}

/**
 * One item: its box, its text (a button that renames it), its handle (drag,
 * or Alt + Up / Down), Delete.
 */
function ChecklistRow({
  boardId,
  item,
  moved,
  onMove,
  onDeleted,
}: {
  boardId: string;
  item: ChecklistItem;
  /** Set (a new object per move) when this item was just moved. */
  moved: { id: string } | null;
  onMove: (direction: -1 | 1) => void;
  onDeleted: () => void;
}) {
  const t = useTranslations('Card');
  const toggle = useToggleChecklistItem(boardId);
  const rename = useUpdateChecklistItem(boardId);
  const remove = useDeleteChecklistItem(boardId);
  const { fail, clear } = useFailureToast();
  const textId = useId();
  // The text being typed (null: not renaming).
  const [draft, setDraft] = useState<string | null>(null);
  // The text as the typing began: what "unchanged" means, even if someone
  // else renames the item meanwhile.
  const start = useRef(item.text);
  const [sending, setSending] = useState(false);
  const saving = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLButtonElement>(null);
  const handle = useRef<HTMLButtonElement | null>(null);
  const {
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  // Moved, the row may have left the page for a moment (and the focus with
  // it): the focus goes back to its handle.
  useEffect(() => {
    if (moved && document.activeElement !== handle.current)
      handle.current?.focus();
  }, [moved]);
  // A new object per request, so asking twice for the same place still runs.
  const [focus, setFocus] = useState<{ to: 'field' | 'text' } | null>(null);
  // The box as clicked, until the board says so (or the click failed):
  // shown on the click itself, before the cached board catches up.
  const [checked, setChecked] = useState<boolean | null>(null);

  useEffect(() => {
    if (focus?.to === 'field') field.current?.focus();
    if (focus?.to === 'text') text.current?.focus();
  }, [focus]);

  const check = (done: boolean) => {
    setChecked(done);
    toggle
      .mutateAsync({ id: item.id, done })
      .then(
        () => clear('checklistCheck'),
        (reason: unknown) => {
          if (isTechnicalError(reason))
            fail('checklistCheck', () => check(done));
        },
      )
      .finally(() => setChecked((now) => (now === done ? null : now)));
  };

  const stop = (refocus: boolean) => {
    setDraft(null);
    if (refocus) setFocus({ to: 'text' });
  };

  const save = (typed: string, refocus: boolean) => {
    if (saving.current) return;
    const value = typed.trim();
    if (!value || value === start.current) {
      stop(refocus);
      return;
    }
    saving.current = true;
    setSending(true);
    rename
      .mutateAsync({ id: item.id, text: value })
      .then(
        () => {
          clear('checklistRename');
          stop(refocus && focusStayed(handle.current?.closest('li')));
        },
        (reason: unknown) => {
          if (isTechnicalError(reason))
            fail('checklistRename', () => save(typed, refocus));
          else stop(refocus && focusStayed(handle.current?.closest('li')));
        },
      )
      .finally(() => {
        saving.current = false;
        setSending(false);
      });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (draft !== null) save(draft, true);
    } else if (event.key === 'Escape' && !sending) {
      stop(true);
    }
  };

  // Gone at once (back if it fails, with a toast): the focus goes on.
  const send = () => {
    remove.mutateAsync(item.id).then(
      () => clear('checklistDelete'),
      (reason: unknown) => {
        if (isTechnicalError(reason)) fail('checklistDelete', send);
      },
    );
  };
  const destroy = () => {
    onDeleted();
    send();
  };

  const renaming = draft !== null;

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
        transition: motion() ? transition : undefined,
      }}
      className={cn(
        'group flex min-h-9 items-center gap-2.5 rounded-md pr-1 pl-2 text-sm/5 text-ink hover:bg-column focus-within:bg-column',
        renaming && 'bg-column py-1',
        isDragging &&
          'relative z-10 bg-card outline-2 outline-accent-orange hover:bg-card',
      )}
    >
      <span className="relative inline-flex size-4.5 shrink-0">
        <input
          type="checkbox"
          checked={checked ?? item.done}
          aria-labelledby={textId}
          onChange={(event) => check(event.target.checked)}
          className="peer m-0 size-4.5 cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-line-strong bg-card checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none invisible absolute inset-0.5 size-3.5 text-primary-foreground peer-checked:visible"
        />
      </span>
      {renaming ? (
        <div
          className={cn(
            fieldBoxVariants({ size: 'md', invalid: false }),
            'h-8 flex-1',
          )}
        >
          <input
            ref={field}
            id={textId}
            type="text"
            aria-label={t('itemText')}
            maxLength={ITEM_MAX}
            readOnly={sending}
            value={draft}
            // Escape here puts the text back, not the modal away.
            data-own-escape=""
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => save(draft, false)}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm/5 text-ink outline-0"
          />
        </div>
      ) : (
        <button
          ref={text}
          id={textId}
          type="button"
          title={t('renameItem')}
          onClick={() => {
            start.current = item.text;
            setDraft(item.text);
            setFocus({ to: 'field' });
          }}
          className={cn(
            'min-w-0 flex-1 cursor-text border-0 bg-transparent p-0 text-left wrap-anywhere text-ink focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
            item.done && 'text-ink-muted line-through',
          )}
        >
          {item.text}
        </button>
      )}
      {/* Always shown, 36 px: a phone has no hover to reveal them. */}
      <span className="flex gap-0.5">
        <Button
          ref={(node) => {
            handle.current = node;
            setActivatorNodeRef(node);
          }}
          variant="ghost"
          icon
          aria-label={t('moveItem', { text: item.text })}
          // Held by a finger, it drags at once: the page scrolls elsewhere.
          className="cursor-grab touch-none"
          {...listeners}
          onKeyDown={(event) => {
            if (!event.altKey) return;
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            onMove(event.key === 'ArrowUp' ? -1 : 1);
          }}
        >
          <GripVertical aria-hidden strokeWidth={1.75} />
        </Button>
        <Button
          variant="ghost"
          icon
          aria-label={t('deleteItem', { text: item.text })}
          onClick={destroy}
        >
          <Trash2 aria-hidden strokeWidth={1.75} />
        </Button>
      </span>
    </li>
  );
}
