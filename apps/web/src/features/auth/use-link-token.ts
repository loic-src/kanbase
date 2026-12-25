'use client';

import { useSyncExternalStore } from 'react';

function onHashChange(changed: () => void) {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
}

const tokenInAddress = () =>
  new URLSearchParams(window.location.hash.slice(1)).get('token');

/**
 * The token of a link sent by email, after the #, which no server receives.
 * Undefined in the page the server sends, null when the address has none.
 * Another link opened in the same tab only changes the #: use the token as
 * the `key` of what depends on it, to start over.
 */
export const useLinkToken = () =>
  useSyncExternalStore(onHashChange, tokenInAddress, () => undefined);
