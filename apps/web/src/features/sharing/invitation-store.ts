'use client';

import { useMemo, useSyncExternalStore } from 'react';

/**
 * The invitation being answered while its guest signs in or up, kept in this
 * tab. Neither its token nor the address may go through a page's address,
 * which servers log.
 */
const KEY = 'kanbase-invitation';

export interface KeptInvitation {
  token: string;
  /** The address invited, to fill in the form. */
  email: string;
}

/** Used when the browser refuses its storage: lost on a full page load. */
let unsaved: string | null = null;

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? unsaved;
  } catch {
    return unsaved;
  }
}

function parse(raw: string | null | undefined): KeptInvitation | null {
  if (!raw) return null;
  try {
    const { token, email } = JSON.parse(raw) as Partial<KeptInvitation>;
    return typeof token === 'string' && typeof email === 'string'
      ? { token, email }
      : null;
  } catch {
    return null;
  }
}

export function keepInvitation(invitation: KeptInvitation): void {
  const raw = JSON.stringify(invitation);
  try {
    sessionStorage.setItem(KEY, raw);
    unsaved = null;
  } catch {
    unsaved = raw;
  }
  changed();
}

export function forgetInvitation(): void {
  unsaved = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept there.
  }
  changed();
}

export const keptInvitation = (): KeptInvitation | null => parse(read());

/** Undefined in the page the server sends. */
export function useKeptInvitation(): KeptInvitation | null | undefined {
  const raw = useSyncExternalStore(subscribe, read, () => undefined);
  return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}
