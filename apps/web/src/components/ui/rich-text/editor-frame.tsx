import type { ReactNode } from 'react';

/**
 * Design system kb-editor: a card framed in line-strong (brand while it
 * has the focus), its bar of tools on top, the text under it.
 */
export function EditorFrame({
  bar,
  children,
}: {
  bar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-md border border-line-strong bg-card focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand">
      <div className="flex min-h-11 items-center border-b border-line px-2.5 py-1">
        {bar}
      </div>
      {children}
    </div>
  );
}
