'use client';

import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from 'react';
import { BrandMark } from '../../components/brand-mark';
import { Button } from '../../components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '../../components/ui/drawer';
import { useStoredChoice } from '../../lib/use-stored-choice';
import { useMe } from '../auth/session';
import { SidebarPanel } from './sidebar-panel';

/** Whether the sidebar is shown on a computer: a choice kept per device. */
export const SIDEBAR_KEY = 'kanbase-sidebar';
type SidebarState = 'open' | 'collapsed';
const isSidebarState = (value: unknown): value is SidebarState =>
  value === 'open' || value === 'collapsed';

/** From this width the sidebar sits beside the page (Tailwind's md). */
const WIDE = '(min-width: 768px)';

const SidebarContext = createContext<{
  collapsed: boolean;
  expand: () => void;
  expandButton: RefCallback<HTMLButtonElement>;
} | null>(null);

/**
 * The signed-in pages' frame (design system Sidebar). On a computer, the
 * sidebar beside the page, collapsed out of sight by its button (the page
 * then shows SidebarOpenButton before its title). On a phone, a bar with a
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
  const setExpandButton = useCallback((node: HTMLButtonElement | null) => {
    expandButton.current = node;
  }, []);

  // The focus goes to the button that brings the sidebar back, or hides it.
  const toggled = useRef(false);
  useEffect(() => {
    if (!toggled.current) return;
    toggled.current = false;
    (collapsed ? expandButton : collapseButton).current?.focus();
  }, [collapsed]);
  const toggle = (next: SidebarState) => {
    toggled.current = true;
    setState(next);
  };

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
    <SidebarContext
      value={{
        collapsed,
        expand: () => toggle('open'),
        expandButton: setExpandButton,
      }}
    >
      <div className="flex min-h-screen">
        {!collapsed && (
          <nav
            aria-label={t('navigation')}
            className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-card md:flex"
          >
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
          </nav>
        )}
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
                  <Button variant="ghost" icon aria-label={t('closeMenu')}>
                    <X aria-hidden strokeWidth={1.75} />
                  </Button>
                </DrawerClose>
              }
            />
          </nav>
        </DrawerContent>
      </Drawer>
    </SidebarContext>
  );
}

/**
 * Brings the collapsed sidebar back, before a page's title (on a computer
 * only: a phone has its menu). Nothing while the sidebar is shown.
 */
export function SidebarOpenButton() {
  const t = useTranslations('Sidebar');
  const { collapsed, expand, expandButton } = useContext(SidebarContext) ?? {};
  if (!collapsed) return null;
  return (
    <Button
      ref={expandButton}
      variant="ghost"
      size="sm"
      icon
      aria-label={t('expand')}
      aria-expanded={false}
      onClick={expand}
      className="-ml-1.5 hidden md:inline-flex"
    >
      <PanelLeftOpen aria-hidden strokeWidth={1.75} />
    </Button>
  );
}
