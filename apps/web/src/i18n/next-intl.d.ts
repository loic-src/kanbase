import type { Locale } from '@kanbase/shared';
import type fr from '../../messages/fr.json';

// Typed languages and message keys: a missing or misspelled key fails tsc.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof fr;
  }
}
