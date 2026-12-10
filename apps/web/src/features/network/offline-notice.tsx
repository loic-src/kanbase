'use client';

import { onlineManager } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { InfoToast, TOP_TOASTER } from '../../components/ui/toast';

const ID = 'offline';

/**
 * While the browser says it is offline, a toast at the top of the page
 * says changes will not be saved (each one that fails still gets its own
 * toast, with Retry). Once back online, « Connexion rétablie » takes its
 * place for 4 s (design system Toast).
 */
export function OfflineNotice() {
  const t = useTranslations('Network');
  useEffect(() => {
    let offline = false;
    const show = (online: boolean) => {
      if (!online) {
        offline = true;
        toast.custom(() => <InfoToast message={t('offline')} />, {
          id: ID,
          toasterId: TOP_TOASTER,
          duration: Infinity,
        });
      } else if (offline) {
        offline = false;
        toast.custom(() => <InfoToast message={t('online')} />, {
          id: ID,
          toasterId: TOP_TOASTER,
          duration: 4000,
        });
      }
    };
    if (!onlineManager.isOnline()) show(false);
    const unsubscribe = onlineManager.subscribe(show);
    return () => {
      unsubscribe();
      toast.dismiss(ID);
    };
  }, [t]);
  return null;
}
