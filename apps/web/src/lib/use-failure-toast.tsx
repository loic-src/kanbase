'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { FailureToast } from '../components/ui/toast';

/** The actions whose technical failure (network, server) a toast reports. */
export type FailureId =
  | 'cardAdd'
  | 'cardTitle'
  | 'cardAssignees'
  | 'cardPriority'
  | 'cardDueDate'
  | 'cardMove'
  | 'cardArchive'
  | 'cardRestore'
  | 'cardDelete'
  | 'cardDescription'
  | 'checklistAdd'
  | 'checklistCheck'
  | 'checklistRename'
  | 'checklistDelete'
  | 'checklistMove'
  | 'listAdd'
  | 'listRename'
  | 'listMove'
  | 'listColor'
  | 'listStatus'
  | 'listDelete'
  | 'boardCreate'
  | 'boardEdit'
  | 'boardDelete'
  | 'boardLeave'
  | 'accountName'
  | 'accountEmail'
  | 'emailChangeCancel'
  | 'accountPassword'
  | 'login'
  | 'signOut'
  | 'signup'
  | 'forgotPassword'
  | 'resetPassword'
  | 'sendConfirmation'
  | 'invitationAccept'
  | 'invitationDecline'
  | 'invite'
  | 'invitationResend'
  | 'invitationCancel'
  | 'memberRemove';

/**
 * Reports an action that failed for a technical reason: a toast that names
 * it, with Retry and Close, kept until one of them. One toast per action:
 * failing again replaces it, and `clear` removes it once the action works.
 * Both stay the same across renders (safe in an effect's dependencies).
 */
export function useFailureToast() {
  const t = useTranslations('Failures');
  return useMemo(() => {
    const fail = (id: FailureId, retry: () => void) => {
      toast.custom(
        () => (
          <FailureToast
            message={t(id)}
            retryLabel={t('retry')}
            closeLabel={t('close')}
            onRetry={() => {
              toast.dismiss(id);
              retry();
            }}
            onClose={() => toast.dismiss(id)}
          />
        ),
        { id, duration: Infinity },
      );
    };
    const clear = (id: FailureId) => {
      toast.dismiss(id);
    };
    return { fail, clear };
  }, [t]);
}
