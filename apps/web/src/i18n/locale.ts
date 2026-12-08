import { DEFAULT_LOCALE, LOCALES, type Locale } from '@kanbase/shared';

/** The chosen language, kept in the browser (no /fr or /en in URLs). */
export const LOCALE_COOKIE = 'kanbase-locale';

/**
 * Dates are formatted in this zone on the server and in the browser alike,
 * so both render the same text (no hydration mismatch).
 */
export const TIME_ZONE = 'Europe/Paris';

export function isLocale(value: unknown): value is Locale {
  return (LOCALES as readonly unknown[]).includes(value);
}

/**
 * The first app language in an Accept-Language header, by preference (q);
 * English when the browser asks for neither.
 */
export function negotiateLocale(acceptLanguage: string | null): Locale {
  const ranges = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.split(';').map((s) => s.trim());
      const q = params.find((p) => p.startsWith('q='));
      return { tag, q: q === undefined ? 1 : Number(q.slice(2)) };
    })
    // q=0 means "not acceptable"; an unreadable q is ignored too.
    .filter(({ tag, q }) => tag !== '' && q > 0 && q <= 1);
  // Array#sort is stable: equal q keep the header's order.
  ranges.sort((a, b) => b.q - a.q);
  for (const { tag } of ranges) {
    const language = tag.split('-')[0]!.toLowerCase();
    if (isLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
}

/** The cookie if it holds an app language, else the browser's choice. */
export function resolveLocale(
  cookie: string | undefined,
  acceptLanguage: string | null,
): Locale {
  return isLocale(cookie) ? cookie : negotiateLocale(acceptLanguage);
}
