import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** A line of the share dialog: a round picture, two lines, then actions. */
export function PersonRow({
  picture,
  name,
  detail,
  stacked = false,
  children,
}: {
  picture: ReactNode;
  name: ReactNode;
  detail: ReactNode;
  /** On a phone, the actions go under the text. */
  stacked?: boolean;
  children?: ReactNode;
}) {
  return (
    <li
      className={cn(
        'flex min-h-12 items-center gap-3',
        stacked && 'max-sm:flex-wrap max-sm:gap-y-1',
      )}
    >
      {picture}
      <div
        className={cn('min-w-0 flex-1 py-1', stacked && 'max-sm:basis-full')}
      >
        <div className="text-sm/5 font-semibold wrap-anywhere">{name}</div>
        <div className="text-[13px]/4 text-ink-muted wrap-anywhere">
          {detail}
        </div>
      </div>
      {children}
    </li>
  );
}

export const sectionTitle =
  'm-0 mt-4 mb-1 text-[13px]/[18px] font-semibold text-ink-muted';
export const sectionList = 'm-0 flex list-none flex-col p-0';
