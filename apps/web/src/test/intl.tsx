import type { Locale } from '@kanbase/shared';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import { TIME_ZONE } from '../i18n/locale';

/** Renders with the texts of one language, as LocaleProvider would. */
export function renderIntl(ui: ReactElement, locale: Locale = 'fr') {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === 'fr' ? fr : en}
      timeZone={TIME_ZONE}
    >
      {ui}
    </NextIntlClientProvider>,
  );
}
