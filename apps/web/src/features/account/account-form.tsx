'use client';

import { useTranslations } from 'next-intl';
import type { FormEvent, ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import { RequestAlert } from '../auth/form-errors';

/**
 * What the account page's three forms share: the refusal above the fields,
 * Cancel (or Escape) and Save. A form being sent cannot be closed: its
 * answer would be lost.
 */
export function AccountForm({
  failure,
  busy,
  disabled = false,
  onSubmit,
  onClose,
  children,
}: {
  failure: unknown;
  busy: boolean;
  disabled?: boolean;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations('Account');
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) onClose();
      }}
      className="flex min-w-0 flex-col gap-4 max-[480px]:pt-1"
    >
      {failure !== null && <RequestAlert error={failure} />}
      {children}
      <div className="flex justify-end gap-2">
        <Button disabled={busy} onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button type="submit" variant="primary" busy={busy} disabled={disabled}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
