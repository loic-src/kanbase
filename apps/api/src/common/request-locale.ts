import { DEFAULT_LOCALE, LOCALES, type Locale } from '@kanbase/shared';
import type { Request } from 'express';

/**
 * The app language of a request, from Accept-Language: the web app sends the
 * one it shows. The default comes first: it wins when any language will do.
 */
export const requestLocale = (req: Request): Locale =>
  (req.acceptsLanguages([DEFAULT_LOCALE, ...LOCALES]) ||
    DEFAULT_LOCALE) as Locale;
