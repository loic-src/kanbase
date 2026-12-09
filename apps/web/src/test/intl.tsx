import type { Locale } from '@kanbase/shared';
import {
  QueryClient,
  QueryClientProvider,
  type DefaultOptions,
} from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement, ReactNode } from 'react';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import { Toaster } from '../components/ui/toast';
import { TIME_ZONE } from '../i18n/locale';

/**
 * Renders with the texts of one language, as LocaleProvider would, and a
 * fresh query client (no retry, unless `queries` says otherwise, filled by
 * `prepare` before the first render), and the toasts.
 */
export function renderIntl(
  ui: ReactElement,
  locale: Locale = 'fr',
  queries: DefaultOptions['queries'] = {},
  prepare?: (queryClient: QueryClient) => void,
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, ...queries },
      mutations: { retry: false },
    },
  });
  prepare?.(queryClient);
  // A wrapper, so rerender() keeps the providers.
  const result = render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider
          locale={locale}
          messages={locale === 'fr' ? fr : en}
          timeZone={TIME_ZONE}
        >
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </QueryClientProvider>
    ),
  });
  return { ...result, queryClient };
}
