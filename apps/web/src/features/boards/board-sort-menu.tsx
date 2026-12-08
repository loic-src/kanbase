'use client';

import { ArrowDownWideNarrow, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { BOARD_SORTS, isBoardSort, type BoardSort } from './board-list';

const LABELS = {
  newest: 'sortNewest',
  oldest: 'sortOldest',
  name: 'sortName',
} as const;

/** « Trier : Plus récents ▾ » (design system Select), its options in a menu. */
export function BoardSortMenu({
  sort,
  onSortChange,
}: {
  sort: BoardSort;
  onSortChange: (sort: BoardSort) => void;
}) {
  const t = useTranslations('Boards');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-line-strong bg-card pr-2 pl-2.5 max-sm:gap-1 text-sm/5 font-semibold whitespace-nowrap text-ink outline-brand hover:bg-column focus-visible:outline-2 focus-visible:outline-offset-1 aria-expanded:outline-2 aria-expanded:outline-offset-1 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-muted">
        <ArrowDownWideNarrow aria-hidden strokeWidth={1.75} />
        {/* On a phone only the icons show, leaving room for the search. */}
        <span className="max-sm:sr-only">
          <span className="text-ink-muted">{t('sortBy')}</span>{' '}
          {t(LABELS[sort])}
        </span>
        <ChevronDown aria-hidden strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t('sortLabel')}>
        <DropdownMenuRadioGroup
          value={sort}
          onValueChange={(value) => isBoardSort(value) && onSortChange(value)}
        >
          {BOARD_SORTS.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {t(LABELS[option])}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
