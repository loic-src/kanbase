'use client';

import { LOCALES, type Locale } from '@kanbase/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useChangeLocale } from '@/i18n/locale-provider';

/** Language names stay in their own language. */
const LANGUAGE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
};

/** Temporary home page text, with a language switch until the account menu exists. */
export function ComingSoon() {
  const t = useTranslations('Home');
  const locale = useLocale();
  const changeLocale = useChangeLocale();

  return (
    <>
      <p className="text-ink-muted">{t('comingSoon')}</p>
      <fieldset className="m-0 flex gap-2 border-0 p-0">
        <legend className="sr-only">{t('language')}</legend>
        {LOCALES.map((option) => (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={option === locale}
            onClick={() => changeLocale(option)}
            className="rounded-md px-2 py-1 text-sm text-ink-muted hover:bg-column aria-pressed:font-semibold aria-pressed:text-ink"
          >
            {LANGUAGE_NAMES[option]}
          </button>
        ))}
      </fieldset>
    </>
  );
}
