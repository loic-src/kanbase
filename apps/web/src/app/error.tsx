'use client';

import { CrashPage } from '../features/errors/crash-page';

/** A page that broke while showing (within the root layout). */
export default function ErrorBoundary({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <CrashPage retry={retry} />;
}
