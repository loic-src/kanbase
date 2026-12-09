'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { ListComposer } from './list-composer';

/**
 * The dashed column after the last list (design system kb-list--new):
 * « Ajouter une liste », which opens its field in place.
 */
export function NewListColumn({
  boardId,
  composing,
  onCompose,
  onCloseComposer,
}: {
  boardId: string;
  composing: boolean;
  onCompose: () => void;
  onCloseComposer: () => void;
}) {
  const t = useTranslations('Board');
  const addButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (!composing && refocus.current) {
      refocus.current = false;
      addButton.current?.focus();
    }
  }, [composing]);

  return (
    <div
      className={cn(
        'w-72 shrink-0 rounded-lg',
        composing
          ? 'border border-edge bg-column px-3 pt-3 pb-3.5'
          : 'border-[1.5px] border-dashed border-edge-strong p-1.5',
      )}
    >
      {composing ? (
        <ListComposer
          boardId={boardId}
          onClose={(again) => {
            refocus.current = again;
            onCloseComposer();
          }}
        />
      ) : (
        <Button
          ref={addButton}
          variant="ghost"
          onClick={onCompose}
          className="w-full justify-start rounded-lg px-2"
        >
          <Plus aria-hidden strokeWidth={1.75} />
          {t('addList')}
        </Button>
      )}
    </div>
  );
}
