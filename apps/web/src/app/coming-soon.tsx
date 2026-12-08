'use client';

import { useTranslations } from 'next-intl';

/** Temporary home page text, until the landing page. */
export function ComingSoon() {
  const t = useTranslations('Home');
  return <p className="text-ink-muted">{t('comingSoon')}</p>;
}
