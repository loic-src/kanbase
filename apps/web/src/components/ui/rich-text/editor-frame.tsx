import type { ReactNode } from 'react';

/**
 * Design system kb-editor: a card framed in line-strong (brand while it
 * has the focus), its bar on top (the tools or a hint, then `end` on the
 * right), the text under it.
 */
export function EditorFrame({
  bar,
  end,
  children,
}: {
  bar: ReactNode;
  end?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-md border border-line-strong bg-card focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand">
      <div className="flex min-h-11 flex-wrap items-center gap-2 border-b border-line px-2.5 py-1">
        <div className="w-full sm:w-auto sm:min-w-0 sm:flex-1">{bar}</div>
        {end && <div className="ml-auto">{end}</div>}
      </div>
      {children}
    </div>
  );
}
