'use client';

import { useCallback } from 'react';
import { toast } from 'sonner';
import { InfoToast } from '../components/ui/toast';

/**
 * Says what happened out of view (« Cette carte n'existe plus. ») in a
 * toast that goes after 4 s. Stays the same across renders.
 */
export function useNotice(): (message: string) => void {
  return useCallback((message: string) => {
    toast.custom(() => <InfoToast message={message} />, { duration: 4000 });
  }, []);
}
