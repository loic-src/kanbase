'use client';

import { LOCALES, type Locale, type User } from '@kanbase/shared';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  UserRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../../components/ui/avatar';
import { WithTooltip } from '../../components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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

const THEMES = [
  ['light', 'themeLight'],
  ['dark', 'themeDark'],
  ['system', 'themeSystem'],
] as const;

/** kb-seg option: the chosen one is a raised card. */
const segOption =
  'h-7 flex-1 cursor-pointer justify-center rounded-sm border border-transparent px-2.5 text-[13px] font-semibold text-ink-muted outline-hidden select-none focus-visible:outline-2 focus-visible:outline-brand data-[state=checked]:border-line data-[state=checked]:bg-card data-[state=checked]:text-ink data-[state=checked]:shadow-[0_2px_0_var(--edge)] focus:text-ink';

/**
 * The account menu (design system Menu), opened upwards from the
 * sidebar's foot (kb-sidebar__account: avatar, name, chevron): who is
 * signed in, the theme, the language (a step of its own that replaces the
 * menu), the account page, signing out. `compact` (the sidebar rail): the avatar alone,
 * named in a tooltip, the menu opening to its right. `onNavigate`: the account page's link was followed.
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
  const [step, setStep] = useState<'main' | 'language'>('main');
  // Keyboard focus follows the step: the chosen language, then back on Langue.
  const languageLine = useRef<HTMLDivElement>(null);
  const chosenLanguage = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const go = (next: 'main' | 'language') => {
    moved.current = true;
    setStep(next);
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (step === 'main' ? languageLine : chosenLanguage).current?.focus();
  }, [step]);
  const name = displayName(user);
  const hasName = name !== user.email;
  const label = t('menuLabel', { name });

  return (
    <DropdownMenu onOpenChange={(open) => open || setStep('main')}>
      {compact ? (
        <WithTooltip label={label}>
          <DropdownMenuTrigger
            aria-label={label}
            className="flex cursor-pointer rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Avatar initials={initials(user)} className="size-9" />
          </DropdownMenuTrigger>
        </WithTooltip>
      ) : (
        <DropdownMenuTrigger
          aria-label={label}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent px-2 text-left text-sm/5 font-semibold text-ink hover:bg-column focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand data-[state=open]:bg-column"
        >
          <Avatar initials={initials(user)} />
          <span className="min-w-0 flex-1 truncate">{name}</span>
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
            <div className="flex items-center gap-3 p-2">
              <Avatar initials={initials(user)} size="lg" />
              <span className="flex min-w-0 flex-col text-[13px]/[18px] text-ink-muted">
                {hasName && (
                  <strong className="truncate text-sm/5 font-semibold text-ink">
                    {name}
                  </strong>
                )}
                <span className="truncate">{user.email}</span>
              </span>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild onSelect={onNavigate}>
              <Link href="/account" className="no-underline">
                <span className="flex-1">{t('title')}</span>
                <UserRound
                  aria-hidden
                  strokeWidth={1.75}
                  className="text-ink-muted"
                />
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('theme')}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={preference}
              onValueChange={(value) => setPreference(value as ThemePreference)}
              className="mx-2 mt-1 mb-2 flex gap-0.5 rounded-md bg-column p-[3px]"
            >
              {THEMES.map(([value, key]) => (
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  className={segOption}
                  check={false}
                  onSelect={(event) => event.preventDefault()}
                >
                  {t(key)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              ref={languageLine}
              onSelect={(event) => {
                event.preventDefault();
                go('language');
              }}
            >
              <span className="flex-1">{t('language')}</span>
              <span
                lang={locale}
                className="flex items-center gap-2 text-ink-muted"
              >
                <Flag locale={locale} />
                {LANGUAGE_NAMES[locale]}
              </span>
              <ChevronRight
                aria-hidden
                strokeWidth={1.75}
                className="text-ink-muted"
              />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>
              <span className="flex-1">{t('signOut')}</span>
              <LogOut
                aria-hidden
                strokeWidth={1.75}
                className="text-ink-muted"
              />
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                go('main');
              }}
              className="font-semibold"
            >
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              <span className="sr-only">{t('back')}</span>
              <span aria-hidden>{t('language')}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="mt-0" />
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(value) => changeLocale(value as Locale)}
            >
              {LOCALES.map((option) => (
                <DropdownMenuRadioItem
                  key={option}
                  value={option}
                  lang={option}
                  ref={option === locale ? chosenLanguage : undefined}
                  // Stays open, back on the main menu, already in the new language.
                  onSelect={(event) => {
                    event.preventDefault();
                    go('main');
                  }}
                >
                  <Flag locale={option} />
                  {LANGUAGE_NAMES[option]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
