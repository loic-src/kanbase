import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { CrashPage } from './crash-page';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  it('says the page does not exist, with a way back to the boards', () => {
    renderIntl(<NotFoundPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page introuvable' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Retour à mes tableaux' })
        .getAttribute('href'),
    ).toBe('/boards');
  });

  it('speaks English too', () => {
    renderIntl(<NotFoundPage />, 'en');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeTruthy();
  });
});

describe('CrashPage', () => {
  let retry: () => void;
  beforeEach(() => {
    retry = vi.fn();
  });

  it('says something went wrong, never the error itself, and offers to try again', () => {
    renderIntl(<CrashPage retry={retry} />);
    const main = screen.getByRole('main', { name: 'Un problème est survenu' });
    expect(main.textContent).not.toContain('Error');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('link', { name: 'Mes tableaux' }).getAttribute('href'),
    ).toBe('/boards');
  });
});
