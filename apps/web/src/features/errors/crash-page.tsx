'use client';

import { CircleAlert, RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button, buttonVariants } from '../../components/ui/button';
import { ErrorPage } from '../../components/ui/error-page';

/**
 * A page that broke while showing (an unexpected error): never the error
 * itself, Retry (shows the page again) and a way back to the boards.
 */
export function CrashPage({ retry }: { retry: () => void }) {
  const t = useTranslations('ErrorPages');
  return (
    <div className="flex min-h-screen flex-col">
      <ErrorPage
        icon={<CircleAlert aria-hidden strokeWidth={1.75} />}
        title={t('crashTitle')}
        text={t('crashText')}
      >
        <Button variant="primary" onClick={retry}>
          <RotateCw aria-hidden strokeWidth={1.75} />
          {t('retry')}
        </Button>
        <Link href="/boards" className={buttonVariants({ variant: 'ghost' })}>
          {t('back')}
        </Link>
      </ErrorPage>
    </div>
  );
}
