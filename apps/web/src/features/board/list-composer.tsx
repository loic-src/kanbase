'use client';

import { useTranslations } from 'next-intl';
import { InlineComposer } from './inline-composer';
import { useCreateList } from './queries';

/** « Ajouter une liste » opened in the dashed column after the last list. */
export function ListComposer({
  boardId,
  onClose,
}: {
  boardId: string;
  /** `refocus`: closed on purpose (Escape, ✕), not by leaving it. */
  onClose: (refocus: boolean) => void;
}) {
  const t = useTranslations('Board');
  const create = useCreateList(boardId);
  return (
    <InlineComposer
      label={t('listName')}
      submitLabel={t('addListSubmit')}
      maxLength={100}
      failure="listAdd"
      add={(title) => create.mutateAsync(title)}
      onClose={onClose}
    />
  );
}
