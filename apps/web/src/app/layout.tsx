import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { OfflineNotice } from '../features/network/offline-notice';
import { LocaleProvider } from '../i18n/locale-provider';
import { themeInitScript } from '../lib/theme';
import { Providers } from './providers';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  weight: ['400', '500', '600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');
  return {
    // A page with a title of its own (a board) shows « … · Kanbase ».
    title: { default: 'Kanbase', template: '%s · Kanbase' },
    description: t('description'),
    icons: '/favicon.svg',
  };
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Resolved per request by src/i18n/request.ts (cookie, else browser).
  const locale = await getLocale();
  return (
    // data-theme is set before hydration by the theme script.
    <html lang={locale} className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* Sets data-theme before the first paint: no flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body>
        <LocaleProvider initialLocale={locale}>
          <Providers>
            {children}
            <OfflineNotice />
          </Providers>
        </LocaleProvider>
      </body>
    </html>
  );
}
