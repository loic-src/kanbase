import type { ReactNode } from 'react';

/** A line of the share dialog: a round picture, two lines, then actions. */
export function PersonRow({
  picture,
  name,
  detail,
  children,
}: {
  picture: ReactNode;
  name: ReactNode;
  detail: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-h-12 items-center gap-3">
      {picture}
      <div className="min-w-0 flex-1 py-1">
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
