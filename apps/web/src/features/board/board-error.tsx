'use client';

import { CircleAlert, RotateCw, WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button, buttonVariants } from '../../components/ui/button';
import { ErrorPage } from '../../components/ui/error-page';
import { isMissingBoard } from './queries';

/**
 * A board that cannot be shown: not found (404, or a link whose id is no
 * UUID), no network, or a server failure; the last two offer to try again.
 */
export function BoardError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const t = useTranslations();
  if (isMissingBoard(error)) {
    return (
      <ErrorPage
        code="404"
        title={t('Board.notFoundTitle')}
        text={t('Board.notFoundText')}
      >
        <Link href="/boards" className={buttonVariants({ variant: 'primary' })}>
          {t('Board.backToBoards')}
        </Link>
      </ErrorPage>
    );
  }
  const offline = error instanceof TypeError;
  const Icon = offline ? WifiOff : CircleAlert;
  return (
    <ErrorPage
      icon={<Icon aria-hidden strokeWidth={1.75} />}
      title={offline ? t('Board.loadFailedTitle') : t('Board.serverTitle')}
      text={offline ? t('Board.loadFailedText') : t('Errors.server')}
    >
      <Button variant="primary" busy={retrying} onClick={onRetry}>
        <RotateCw aria-hidden strokeWidth={1.75} />
        {t('Board.retry')}
      </Button>
      <Link href="/boards" className={buttonVariants({ variant: 'ghost' })}>
        {t('Board.back')}
      </Link>
    </ErrorPage>
  );
}
