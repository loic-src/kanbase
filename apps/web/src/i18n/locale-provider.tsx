'use client';

import type { Locale } from '@kanbase/shared';
import { NextIntlClientProvider } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import { LOCALE_COOKIE, TIME_ZONE } from './locale';

// Both languages are in the browser, so switching needs no server round trip.
const MESSAGES: Record<Locale, typeof fr> = { fr, en };
const ONE_YEAR = 60 * 60 * 24 * 365;

const ChangeLocaleContext = createContext<(locale: Locale) => void>(() => {
  throw new Error('useChangeLocale() must be used inside <LocaleProvider>');
});

/**
 * The texts of the current language for client components. initialLocale
 * is the one the server resolved, so the first render matches its HTML.
 */
export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initialLocale);
  const router = useRouter();

  const changeLocale = useCallback(
    (next: Locale) => {
      setLocale(next);
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
      document.documentElement.lang = next;
      // Server-rendered parts (metadata) catch up in the background.
      startTransition(() => router.refresh());
    },
    [router],
  );

  return (
    <ChangeLocaleContext.Provider value={changeLocale}>
      <NextIntlClientProvider
        locale={locale}
        messages={MESSAGES[locale]}
        timeZone={TIME_ZONE}
      >
        {children}
      </NextIntlClientProvider>
    </ChangeLocaleContext.Provider>
  );
}

/** Switches the whole app to another language at once, and remembers it. */
export function useChangeLocale(): (locale: Locale) => void {
  return useContext(ChangeLocaleContext);
}
