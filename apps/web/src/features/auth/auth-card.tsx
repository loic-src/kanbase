import type { ReactNode } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { cn } from '../../lib/utils';

/** A link of the card's text. */
export const authLink = 'font-semibold text-brand-text';

/** The layout of the pages used signed out: a card on the dot grid (design system AuthForm). */
export function AuthCard({
  title,
  subtitle,
  footer,
  wide = false,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  /** Under a line: the way to another page. */
  footer?: ReactNode;
  /** For the sign-up form's name pair. */
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dots px-4 py-12">
      <section
        className={cn(
          'flex w-full flex-col gap-4 rounded-lg border border-line bg-card p-8 text-ink max-[480px]:px-5 max-[480px]:py-6',
          wide ? 'max-w-[440px]' : 'max-w-[400px]',
        )}
      >
        <div className="flex items-center gap-2.5 text-[22px]/7 font-extrabold tracking-[-0.03em]">
          <BrandMark className="size-9" />
          Kanbase
        </div>
        <header className="mt-2 mb-1 flex flex-col gap-1">
          <h1 className="text-2xl/[30px] font-bold tracking-[-0.02em]">
            {title}
          </h1>
          <p className="text-sm text-ink-muted">{subtitle}</p>
        </header>
        {children}
        {footer !== undefined && (
          <p className="mt-1 border-t border-line pt-4 text-center text-sm text-ink-muted">
            {footer}
          </p>
        )}
      </section>
    </main>
  );
}

/** While a session is checked: the dot grid alone, no flash of a form. */
export function AuthPending() {
  return <main aria-busy className="min-h-screen bg-dots" />;
}
