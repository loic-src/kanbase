'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False in the page the server sends, true once React runs it. Until then a
 * form has no `onSubmit`: the browser would send it by itself.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
