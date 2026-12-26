'use client';

import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from '../../components/brand-mark';
import { Button } from '../../components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '../../components/ui/drawer';
import { useStoredChoice } from '../../lib/use-stored-choice';
import { ConfirmEmailBanner } from '../account/confirm-email-banner';
import { useMe } from '../auth/session';
import { cn } from '../../lib/utils';
import { SidebarPanel } from './sidebar-panel';
import { SidebarRail } from './sidebar-rail';

/** Whether the sidebar is shown on a computer: a choice kept per device. */
export const SIDEBAR_KEY = 'kanbase-sidebar';
type SidebarState = 'open' | 'collapsed';
const isSidebarState = (value: unknown): value is SidebarState =>
  value === 'open' || value === 'collapsed';

/** From this width the sidebar sits beside the page (Tailwind's md). */
const WIDE = '(min-width: 768px)';

/**
 * The signed-in pages' frame (design system Sidebar). On a computer, the
 * sidebar beside the page, collapsed by its button into a rail (64 px:
 * icons and board badges, its own button to expand it). On a phone, a bar with a
 * menu button and the brand; the menu is the sidebar, from the left. Until
 * the user is known, the page alone (it shows its own waiting or error).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('Sidebar');
  const { data: user } = useMe();
  const [state, setState] = useStoredChoice(
    SIDEBAR_KEY,
    isSidebarState,
    'open',
  );
  const collapsed = state === 'collapsed';
  const [menuOpen, setMenuOpen] = useState(false);
  const collapseButton = useRef<HTMLButtonElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);

  // The focus goes to the button that appears: expand, or collapse.
  const toggled = useRef(false);
  useEffect(() => {
    if (!toggled.current) return;
    toggled.current = false;
    (collapsed ? expandButton : collapseButton).current?.focus();
  }, [collapsed]);
  // It slides only once toggled here: not as the stored state is read on load.
  const [sliding, setSliding] = useState(false);
  const toggle = (next: SidebarState) => {
    toggled.current = true;
    setSliding(true);
    setState(next);
  };
  // The content that comes in fades in as the sidebar slides; its width
  // stays that of the sidebar at rest (less its border) while it does.
  const content = (width: string) =>
    cn(
      'flex min-h-0 flex-1 shrink-0 flex-col',
      width,
      sliding && 'animate-in duration-200 fade-in-0 motion-reduce:animate-none',
    );

  // A window widened past a phone's (a tablet turned): the menu, hidden
  // there, would leave its scrim's hold on the page.
  useEffect(() => {
    if (!menuOpen) return;
    const wide = window.matchMedia(WIDE);
    const close = () => {
      if (wide.matches) setMenuOpen(false);
    };
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, [menuOpen]);

  if (!user) return children;

  return (
    <>
      <div className="flex min-h-screen">
        <nav
          aria-label={t('navigation')}
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-line bg-card md:flex',
            collapsed ? 'w-16' : 'w-64',
            sliding &&
              'transition-[width] duration-200 ease-out motion-reduce:transition-none',
          )}
        >
          {collapsed ? (
            <div
              key="rail"
              className={content('w-[calc(--spacing(16)-1px)] items-center')}
            >
              <SidebarRail
                user={user}
                expandButton={
                  <Button
                    ref={expandButton}
                    variant="ghost"
                    icon
                    aria-label={t('expand')}
                    aria-expanded={false}
                    onClick={() => toggle('open')}
                  >
                    <PanelLeftOpen aria-hidden strokeWidth={1.75} />
                  </Button>
                }
              />
            </div>
          ) : (
            <div key="panel" className={content('w-[calc(--spacing(64)-1px)]')}>
              <SidebarPanel
                user={user}
                closeButton={
                  <Button
                    ref={collapseButton}
                    variant="ghost"
                    size="sm"
                    icon
                    aria-label={t('collapse')}
                    aria-expanded
                    onClick={() => toggle('collapsed')}
                  >
                    <PanelLeftClose aria-hidden strokeWidth={1.75} />
                  </Button>
                }
              />
            </div>
          )}
        </nav>
        <div data-slot="app-page" className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-line bg-card px-3 md:hidden">
            <Button
              variant="ghost"
              icon
              aria-label={t('openMenu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu aria-hidden strokeWidth={1.75} />
            </Button>
            <Link
              href="/boards"
              className="flex items-center gap-2 text-lg/[22px] font-extrabold tracking-[-0.03em] text-ink no-underline"
            >
              <BrandMark className="size-7" />
              Kanbase
            </Link>
          </div>
          <ConfirmEmailBanner />
          {children}
        </div>
      </div>
      <Drawer open={menuOpen} onOpenChange={setMenuOpen}>
        <DrawerContent
          side="left"
          aria-describedby={undefined}
          // Escape in the boards' search only closes the search.
          onEscapeKeyDown={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest('[data-own-escape]')
            )
              event.preventDefault();
          }}
        >
          <DrawerTitle className="sr-only">{t('menu')}</DrawerTitle>
          <nav
            aria-label={t('navigation')}
            className="flex min-h-0 flex-1 flex-col"
          >
            <SidebarPanel
              user={user}
              onNavigate={() => setMenuOpen(false)}
              closeButton={
                <DrawerClose asChild>
                  <Button
                    variant="ghost"
                    icon
                    aria-label={t('closeMenu')}
                    className="-mr-1"
                  >
                    <X aria-hidden strokeWidth={1.75} />
                  </Button>
                </DrawerClose>
              }
            />
          </nav>
        </DrawerContent>
      </Drawer>
    </>
  );
}
