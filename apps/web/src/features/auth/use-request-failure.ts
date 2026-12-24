'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';

/**
 * The refusal shown above a form's fields. After a 429, the form waits as
 * long as the API asked (`waiting`), then the refusal goes away.
 */
export function useRequestFailure() {
  const [failure, setFailure] = useState<unknown>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);

  useEffect(() => {
    if (blockedUntil === null) return;
    const timer = setTimeout(() => {
      setBlockedUntil(null);
      setFailure(null);
    }, blockedUntil - Date.now());
    return () => clearTimeout(timer);
  }, [blockedUntil]);

  const show = useCallback((error: unknown) => {
    setFailure(error);
    // A wait already over (0) disables nothing: the alert just stays.
    if (error instanceof ApiError && error.retryAfter) {
      setBlockedUntil(Date.now() + error.retryAfter * 1000);
    }
  }, []);
  const hide = useCallback(() => setFailure(null), []);

  return { failure, waiting: blockedUntil !== null, show, hide };
}
