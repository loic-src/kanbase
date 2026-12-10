'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { buttonVariants } from '../../components/ui/button';
import { ErrorPage } from '../../components/ui/error-page';

/** An address that leads nowhere (design system ErrorPage, 404). */
export function NotFoundPage() {
  const t = useTranslations('ErrorPages');
  return (
    <div className="flex min-h-screen flex-col">
      <ErrorPage code="404" title={t('notFoundTitle')} text={t('notFoundText')}>
        <Link href="/boards" className={buttonVariants({ variant: 'primary' })}>
          {t('backToBoards')}
        </Link>
      </ErrorPage>
    </div>
  );
}
