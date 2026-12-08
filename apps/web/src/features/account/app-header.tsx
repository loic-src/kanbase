import type { User } from '@kanbase/shared';
import Link from 'next/link';
import { BrandMark } from '../../components/brand-mark';
import { AccountMenu } from './account-menu';

/** The bar on top of the signed-in pages: the brand, then the account. */
export function AppHeader({ user }: { user: User }) {
  return (
    <header className="flex min-h-16 items-center gap-4 border-b border-line bg-card px-6">
      <Link
        href="/boards"
        className="flex items-center gap-2 text-ink no-underline"
      >
        <BrandMark className="size-8" />
        <span className="text-xl/6 font-extrabold tracking-[-0.03em]">
          Kanbase
        </span>
      </Link>
      <div className="flex-1" />
      <AccountMenu user={user} />
    </header>
  );
}
