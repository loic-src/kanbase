'use client';

import { onlineManager } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { InfoToast, TOP_TOASTER } from '../../components/ui/toast';
import { apiFetch } from '../../lib/api';
import { connection } from '../../lib/connection';

const ID = 'offline';
/** How often to ask whether Kanbase answers again. */
const CHECK_EVERY = 5000;

/**
 * While the connection is lost, a toast at the top of the page says
 * changes will not be saved (each one that fails still gets its own toast,
 * with Retry). Lost = the browser says it is offline, or Kanbase stopped
 * answering (`connection`: a phone whose Wi-Fi is cut stays « online » on
 * mobile data). The browser's word comes back by itself; Kanbase is asked
 * every 5 s (`GET /health`). Once back, « Connexion rétablie » takes the
 * toast's place for 4 s (design system Toast).
 */
export function OfflineNotice() {
  const t = useTranslations('Network');
  useEffect(() => {
    let shown = false;
    let checks: ReturnType<typeof setInterval> | undefined;
    const update = () => {
      const online = onlineManager.isOnline();
      const lost = !online || !connection.isReachable();
      // Asking only makes sense when the browser has a network.
      if (lost && online && checks === undefined) {
        checks = setInterval(() => {
          apiFetch('/health').catch(() => undefined);
        }, CHECK_EVERY);
      } else if ((!lost || !online) && checks !== undefined) {
        clearInterval(checks);
        checks = undefined;
      }
      if (lost && !shown) {
        shown = true;
        toast.custom(() => <InfoToast message={t('offline')} />, {
          id: ID,
          toasterId: TOP_TOASTER,
          duration: Infinity,
        });
      } else if (!lost && shown) {
        shown = false;
        toast.custom(() => <InfoToast message={t('online')} />, {
          id: ID,
          toasterId: TOP_TOASTER,
          duration: 4000,
        });
      }
    };
    update();
    const stopBrowser = onlineManager.subscribe(update);
    const stopConnection = connection.subscribe(update);
    return () => {
      stopBrowser();
      stopConnection();
      if (checks !== undefined) clearInterval(checks);
      toast.dismiss(ID);
    };
  }, [t]);
  return null;
}
