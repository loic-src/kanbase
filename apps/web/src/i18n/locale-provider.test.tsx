import { fireEvent, render, screen } from '@testing-library/react';
import { useTimeZone, useTranslations } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider, useChangeLocale } from './locale-provider';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

function Page() {
  const t = useTranslations('Home');
  const changeLocale = useChangeLocale();
  return (
    <>
      <p>{t('comingSoon')}</p>
      <button type="button" onClick={() => changeLocale('en')}>
        English
      </button>
    </>
  );
}

afterEach(() => {
  document.cookie = 'kanbase-locale=; max-age=0; path=/';
  document.documentElement.lang = '';
});

describe('LocaleProvider', () => {
  it('formats dates in the same time zone as the server', () => {
    function Zone() {
      return <p>{useTimeZone()}</p>;
    }
    render(
      <LocaleProvider initialLocale="fr">
        <Zone />
      </LocaleProvider>,
    );
    expect(screen.getByText('Europe/Paris')).toBeTruthy();
  });

  it('renders the texts of the initial language', () => {
    render(
      <LocaleProvider initialLocale="fr">
        <Page />
      </LocaleProvider>,
    );
    expect(screen.getByText('Kanbase arrive bientôt.')).toBeTruthy();
  });

  it('switches language at once, without waiting for the server', () => {
    render(
      <LocaleProvider initialLocale="fr">
        <Page />
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    // refresh() is a mock that never re-renders: the text came from the client.
    expect(screen.getByText('Kanbase is coming soon.')).toBeTruthy();
    expect(document.documentElement.lang).toBe('en');
    expect(document.cookie).toContain('kanbase-locale=en');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
