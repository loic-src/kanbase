import { useId, type ReactNode } from 'react';

/**
 * A page that cannot show what was asked (design system ErrorPage), on the
 * dotted background: a code ("404") or an icon, a title, a text, then
 * its actions.
 */
export function ErrorPage({
  code,
  icon,
  title,
  text,
  children,
}: {
  code?: string;
  /** Shown in a round badge when there is no code. */
  icon?: ReactNode;
  title: string;
  text: string;
  /** The actions (buttons, links). */
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <main
      aria-labelledby={titleId}
      className="flex flex-1 items-center justify-center bg-dots px-6 py-12"
    >
      <div className="flex max-w-110 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
        {code ? (
          <p
            aria-hidden
            className="m-0 text-[56px]/[60px] font-extrabold tracking-[-0.04em] text-brand-text"
          >
            {code}
          </p>
        ) : (
          <span className="flex size-14 items-center justify-center rounded-full bg-column text-ink-muted [&_svg]:size-7">
            {icon}
          </span>
        )}
        <h1 id={titleId} className="m-0 mt-1 text-xl/[26px] font-bold">
          {title}
        </h1>
        <p className="m-0 mb-2 text-sm/[22px] wrap-anywhere text-ink-muted">
          {text}
        </p>
        <div className="flex flex-wrap justify-center gap-2">{children}</div>
      </div>
    </main>
  );
}
