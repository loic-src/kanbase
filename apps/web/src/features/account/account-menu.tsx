'use client';

import { LOCALES, type Locale, type User } from '@kanbase/shared';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Languages,
  LogOut,
  SunMoon,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState, type Ref } from 'react';
import { Avatar } from '../../components/ui/avatar';
import { WithTooltip } from '../../components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { useChangeLocale } from '../../i18n/locale-provider';
import { isTechnicalError } from '../../lib/api-errors';
import type { ThemePreference } from '../../lib/theme';
import { useFailureToast } from '../../lib/use-failure-toast';
import { useTheme } from '../../lib/use-theme';
import { useLogout } from '../auth/session';
import { Flag, LANGUAGE_NAMES } from './flags';
import { displayName, initials } from './initials';

const THEMES = {
  light: 'themeLight',
  dark: 'themeDark',
  system: 'themeSystem',
} as const;

type Step = 'theme' | 'language';

const icon = { 'aria-hidden': true, strokeWidth: 1.75 } as const;

/** A preference: its name, its current value, and a step to change it. */
function PreferenceLine({
  ref,
  icon: Icon,
  name,
  value,
  lang,
  onOpen,
}: {
  ref?: Ref<HTMLDivElement>;
  icon: LucideIcon;
  name: string;
  value: string;
  lang?: string;
  onOpen: () => void;
}) {
  return (
    <DropdownMenuItem
      ref={ref}
      onSelect={(event) => {
        event.preventDefault();
        onOpen();
      }}
    >
      <Icon {...icon} className="text-ink-muted" />
      <span className="flex-1">{name}</span>
      <span lang={lang} className="text-ink-muted">
        {value}
      </span>
      <ChevronRight {...icon} className="text-ink-muted" />
    </DropdownMenuItem>
  );
}

/**
 * The account menu (design system Menu), opened upwards from the
 * sidebar's foot (kb-sidebar__account: avatar, name, email, chevron): the
 * account page; the preferences, theme and language, two lines alike, each
 * with its current value and a step of its own that replaces the menu;
 * signing out. `compact` (the sidebar rail): the avatar alone, named in a
 * tooltip, the menu opening to its right. `onNavigate`: the account page's
 * link was followed.
 */
export function AccountMenu({
  user,
  compact = false,
  onNavigate,
}: {
  user: User;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations('Account');
  const locale = useLocale() as Locale;
  const changeLocale = useChangeLocale();
  const { preference, setPreference } = useTheme();
  const logout = useLogout();
  const { fail } = useFailureToast();
  // No network: still signed in, and a toast says so (the page then
  // reloads on success, taking the toast with it).
  const signOut = () =>
    logout.mutate(undefined, {
      onError: (error) => {
        if (isTechnicalError(error)) fail('signOut', signOut);
      },
    });
  const [step, setStep] = useState<'main' | Step>('main');
  // Keyboard focus follows the step: the chosen option, then back on the
  // line that opened it.
  const openedLine = useRef<HTMLDivElement>(null);
  const chosen = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<Step | null>(null);
  const openStep = (next: Step) => {
    setOpened(next);
    setStep(next);
  };
  const lineRef = (line: Step) => (line === opened ? openedLine : undefined);
  useEffect(() => {
    if (opened) (step === 'main' ? openedLine : chosen).current?.focus();
  }, [step, opened]);
  // A choice keeps the menu open, back on its main view, already changed.
  const backToMain = (event: Event) => {
    event.preventDefault();
    setStep('main');
  };
  const name = displayName(user);
  const label = t('menuLabel', { name });

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) return;
        setStep('main');
        setOpened(null);
      }}
    >
      {compact ? (
        <WithTooltip label={label}>
          <DropdownMenuTrigger
            aria-label={label}
            className="flex cursor-pointer rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Avatar
              personId={user.id}
              initials={initials(user)}
              className="size-9"
            />
          </DropdownMenuTrigger>
        </WithTooltip>
      ) : (
        <DropdownMenuTrigger
          aria-label={label}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent pr-1.5 pl-2 text-left text-sm/5 font-semibold text-ink hover:bg-column focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand data-[state=open]:bg-column"
        >
          <Avatar personId={user.id} initials={initials(user)} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{name}</span>
            {name !== user.email && (
              <span className="truncate text-xs/4 font-normal text-ink-muted">
                {user.email}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden
            strokeWidth={1.75}
            className="size-4 shrink-0 text-ink-muted"
          />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent
        side={compact ? 'right' : 'top'}
        align={compact ? 'end' : 'start'}
        className="w-58"
      >
        {step === 'main' ? (
          <>
            <DropdownMenuItem asChild onSelect={onNavigate}>
              <Link href="/account" className="no-underline">
                <UserRound {...icon} className="text-ink-muted" />
                {t('title')}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <PreferenceLine
              ref={lineRef('theme')}
              icon={SunMoon}
              name={t('theme')}
              value={t(THEMES[preference])}
              onOpen={() => openStep('theme')}
            />
            <PreferenceLine
              ref={lineRef('language')}
              icon={Languages}
              name={t('language')}
              value={LANGUAGE_NAMES[locale]}
              lang={locale}
              onOpen={() => openStep('language')}
            />
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>
              <LogOut {...icon} className="text-ink-muted" />
              {t('signOut')}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={backToMain} className="font-semibold">
              <ChevronLeft {...icon} />
              <span className="sr-only">{t('back')}</span>
              <span aria-hidden>{t(step)}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="mt-0" />
            {step === 'theme' ? (
              <DropdownMenuRadioGroup
                value={preference}
                onValueChange={(value) =>
                  setPreference(value as ThemePreference)
                }
              >
                {(Object.keys(THEMES) as ThemePreference[]).map((option) => (
                  <DropdownMenuRadioItem
                    key={option}
                    value={option}
                    ref={option === preference ? chosen : undefined}
                    onSelect={backToMain}
                  >
                    {t(THEMES[option])}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            ) : (
              <DropdownMenuRadioGroup
                value={locale}
                onValueChange={(value) => changeLocale(value as Locale)}
              >
                {LOCALES.map((option) => (
                  <DropdownMenuRadioItem
                    key={option}
                    value={option}
                    lang={option}
                    ref={option === locale ? chosen : undefined}
                    onSelect={backToMain}
                  >
                    <Flag locale={option} />
                    {LANGUAGE_NAMES[option]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
