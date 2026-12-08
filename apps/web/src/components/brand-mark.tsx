/* eslint-disable @next/next/no-img-element -- static SVG logos, no resizing needed */

import { cn } from '../lib/utils';

/** The Kanbase mark, one drawing per theme. Decorative: the name sits next to it. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <>
      <img
        src="/logo-light.svg"
        alt=""
        aria-hidden
        className={cn('block dark:hidden', className)}
      />
      <img
        src="/logo-dark.svg"
        alt=""
        aria-hidden
        className={cn('hidden dark:block', className)}
      />
    </>
  );
}
