'use client';

import { CircleAlert, RotateCw, WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useId } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { isMissingBoard } from './queries';

/**
 * A board that cannot be shown (design system ErrorPage): not found (404,
 * or a link whose id is no UUID), no network, or a server failure; the last
 * two offer to try again.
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
  const titleId = useId();
  const missing = isMissingBoard(error);
  const offline = error instanceof TypeError;

  const title = missing
    ? t('Board.notFoundTitle')
    : offline
      ? t('Board.loadFailedTitle')
      : t('Board.serverTitle');
  const text = missing
    ? t('Board.notFoundText')
    : offline
      ? t('Board.loadFailedText')
      : t('Errors.server');
  const Icon = offline ? WifiOff : CircleAlert;

  return (
    <main
      aria-labelledby={titleId}
      className="flex flex-1 items-center justify-center bg-dots px-6 py-12"
    >
      <div className="flex max-w-110 flex-col items-center gap-3 rounded-lg border border-line bg-card px-8 py-10 text-center">
        {missing ? (
          <p
            aria-hidden
            className="m-0 text-[56px]/[60px] font-extrabold tracking-[-0.04em] text-brand-text"
          >
            404
          </p>
        ) : (
          <span className="flex size-14 items-center justify-center rounded-full bg-column text-ink-muted">
            <Icon aria-hidden strokeWidth={1.75} className="size-7" />
          </span>
        )}
        <h1 id={titleId} className="m-0 mt-1 text-xl/[26px] font-bold">
          {title}
        </h1>
        <p className="m-0 mb-2 text-sm/[22px] text-ink-muted">{text}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {missing ? (
            <Link
              href="/boards"
              className={buttonVariants({ variant: 'primary' })}
            >
              {t('Board.backToBoards')}
            </Link>
          ) : (
            <>
              <Button variant="primary" busy={retrying} onClick={onRetry}>
                <RotateCw aria-hidden strokeWidth={1.75} />
                {t('Board.retry')}
              </Button>
              <Link
                href="/boards"
                className={buttonVariants({ variant: 'ghost' })}
              >
                {t('Board.back')}
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
