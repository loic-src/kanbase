import type { Locale } from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { BrandMark } from '../../components/brand-mark';
import { buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import enDark from './shots/board-en-dark.png';
import enLight from './shots/board-en-light.png';
import frDark from './shots/board-fr-dark.png';
import frLight from './shots/board-fr-light.png';

/*
 * Imported, not served from public/: each picture's address holds a hash
 * of its content, so a new one (`npm run screenshots`) is never hidden by
 * the old one in a cache.
 */
const SHOTS: Record<Locale, Record<'light' | 'dark', StaticImageData>> = {
  en: { light: enLight, dark: enDark },
  fr: { light: frLight, dark: frDark },
};

const SOURCE_CODE = 'https://github.com/loic-src/kanbase';

/** GitHub's mark (Lucide has none): a stroke drawing, as the other icons. */
function GitHubMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-4"
    >
      <path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.8 5.8 3.1 5.8 3.1a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
    </svg>
  );
}

/**
 * The landing page (design system kb-lp, the « Landing page » mockup): a
 * bar to sign in or up, the pitch, a board as Kanbase shows it (a picture
 * per language and theme, made by `npm run screenshots`), then the API's
 * documentation and the source code. At least as tall as the window: the
 * picture fills the space left (640 px at most), fading out at its bottom,
 * and keeps 320 px at least: on a small screen the page scrolls instead.
 */
export function LandingPage() {
  const t = useTranslations('Landing');
  const locale = useLocale() as Locale;
  const shot = (theme: 'light' | 'dark') => (
    <Image
      src={SHOTS[locale][theme]}
      alt={t('shotAlt')}
      // Given too: the unit tests load a picture as its address alone.
      width={2160}
      height={1350}
      priority
      // Never under 640 px (cropped on a phone), never over 1037 px.
      sizes="(max-width: 680px) 640px, (max-width: 1077px) calc(100vw - 40px), 1037px"
      // At least 640 px wide, cropped on a phone: legible, not shrunk.
      className={cn(
        'w-full max-w-none min-w-160',
        theme === 'light' ? 'block dark:hidden' : 'hidden dark:block',
      )}
    />
  );

  return (
    <div className="flex min-h-svh flex-col bg-paper text-ink">
      <header className="flex h-18 shrink-0 items-center gap-6 border-b border-line bg-card px-5 max-sm:gap-2 min-[960px]:px-14">
        <Link
          href="/"
          className="flex items-center gap-2 text-xl/6 font-extrabold tracking-[-0.03em] text-ink no-underline"
        >
          <BrandMark className="size-8" />
          {/* On a narrow phone, the mark alone: the buttons need the room. */}
          <span className="max-[480px]:sr-only">Kanbase</span>
        </Link>
        <span className="grow" />
        <Link href="/login" className={buttonVariants({ variant: 'ghost' })}>
          {t('signIn')}
        </Link>
        <Link href="/signup" className={buttonVariants({ variant: 'primary' })}>
          {t('signUp')}
        </Link>
      </header>

      <main className="flex grow basis-0 flex-col">
        <section className="flex flex-col items-center gap-4.5 px-5 pt-16 pb-10 text-center min-[960px]:px-14">
          <h1 className="m-0 max-w-205 text-[38px]/11 font-extrabold tracking-[-0.035em] min-[960px]:text-[56px]/[62px]">
            {t.rich('title', {
              em: (chunks) => (
                <em className="text-brand-text not-italic">{chunks}</em>
              ),
            })}
          </h1>
          <p className="m-0 max-w-160 text-lg/7 text-ink-muted">{t('lead')}</p>
        </section>

        <div className="landing-halo flex min-h-90 grow basis-0 flex-col items-center overflow-hidden border-b border-line px-5 pt-10 min-[960px]:px-14">
          <figure className="landing-fade m-0 w-full max-w-259.25 flex-[1_1_auto] overflow-hidden rounded-lg border border-line bg-card shadow-shot min-h-80 max-h-160">
            {shot('light')}
            {shot('dark')}
          </figure>
        </div>
      </main>

      {/* Low: 16 px above and below, 8 px between lines once it wraps. */}
      <footer className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 bg-card px-5 py-4 text-sm/5 text-ink-muted min-[960px]:px-14">
        <span className="flex items-center gap-2 font-extrabold tracking-[-0.03em] text-ink">
          <BrandMark className="size-6" />
          Kanbase
        </span>
        <span>{t('copyright')}</span>
        <span className="grow" />
        <a
          href="/api/docs"
          className="text-ink-muted no-underline hover:text-ink hover:underline"
        >
          {t('apiDocs')}
        </a>
        <a
          href={SOURCE_CODE}
          className="inline-flex items-center gap-1.5 text-ink-muted no-underline hover:text-ink hover:underline"
        >
          <GitHubMark />
          {t('sourceCode')}
        </a>
      </footer>
    </div>
  );
}
