import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { CrashPage } from './crash-page';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  it('says the page does not exist, with a way back to the boards', () => {
    renderIntl(<NotFoundPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Back to my boards' })
        .getAttribute('href'),
    ).toBe('/boards');
  });

  it('speaks French too', () => {
    renderIntl(<NotFoundPage />, 'fr');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page introuvable' }),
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
    const main = screen.getByRole('main', { name: 'Something went wrong' });
    expect(main.textContent).not.toContain('Error');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('link', { name: 'My boards' }).getAttribute('href'),
    ).toBe('/boards');
  });
});
