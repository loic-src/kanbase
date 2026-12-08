import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { themeInitScript } from '../lib/theme';
import { Providers } from './providers';
import '../styles/ds/kanbase-tokens.css';
import '../styles/ds/bundle.css';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  weight: ['400', '500', '600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kanbase',
  description: 'Kanban pour organiser ses projets perso et freelance.',
  icons: '/favicon.svg',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-theme is set before hydration by the theme script.
    <html lang="fr" className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* Sets data-theme before the first paint: no flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
