import type { Locale } from '@kanbase/shared';

/*
 * Flags of the languages (design system Menu fiche). Their colours are the
 * flags' own, outside the tokens, as the fiche says. Decorative: the
 * language's name is written next to them.
 */
const frame =
  'h-3.5 w-[21px] shrink-0 overflow-hidden rounded-[2px] shadow-[0_0_0_1px_var(--line)]';

function FlagFr() {
  return (
    <svg viewBox="0 0 3 2" aria-hidden className={frame}>
      <rect width="1" height="2" fill="#000091" />
      <rect x="1" width="1" height="2" fill="#fff" />
      <rect x="2" width="1" height="2" fill="#e1000f" />
    </svg>
  );
}

function FlagUk() {
  return (
    <svg
      viewBox="7.5 0 45 30"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      className={frame}
    >
      <rect width="60" height="30" fill="#012169" />
      <path d="M0 0l60 30M60 0L0 30" stroke="#fff" strokeWidth="6" />
      <path d="M0 0l60 30M60 0L0 30" stroke="#c8102e" strokeWidth="2" />
      <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
      <path d="M30 0v30M0 15h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}

export function Flag({ locale }: { locale: Locale }) {
  return locale === 'fr' ? <FlagFr /> : <FlagUk />;
}

/** Language names stay in their own language. */
export const LANGUAGE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
};
