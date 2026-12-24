import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { LandingPage } from './landing-page';

describe('LandingPage', () => {
  it('says what Kanbase is, the end of its title set apart', () => {
    renderIntl(<LandingPage />);
    const title = screen.getByRole('heading', { level: 1 });
    expect(title.textContent).toBe("Know what's next, at a glance.");
    expect(title.querySelector('em')?.textContent).toBe('at a glance.');
    expect(
      screen.getByText(/one board per project, one list per step/),
    ).toBeTruthy();
  });

  it('leads to signing in and signing up', () => {
    renderIntl(<LandingPage />);
    const nav = screen.getByRole('banner');
    expect(
      within(nav).getByRole('link', { name: 'Sign in' }).getAttribute('href'),
    ).toBe('/login');
    expect(
      within(nav)
        .getByRole('link', { name: 'Create an account' })
        .getAttribute('href'),
    ).toBe('/signup');
  });

  it('shows a board, in the page’s language, one picture per theme', () => {
    renderIntl(<LandingPage />, 'fr');
    const shots = screen.getAllByRole('img', {
      name: /^Un tableau Kanbase/,
    });
    expect(shots.map((shot) => shot.getAttribute('src'))).toEqual([
      expect.stringContaining('board-fr-light.png'),
      expect.stringContaining('board-fr-dark.png'),
    ]);
  });

  it('ends with the API documentation and the source code', () => {
    renderIntl(<LandingPage />);
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('© 2026 Kanbase');
    expect(
      within(footer)
        .getByRole('link', { name: 'API documentation' })
        .getAttribute('href'),
    ).toBe('/api/docs');
    expect(
      within(footer)
        .getByRole('link', { name: /Source code on GitHub/ })
        .getAttribute('href'),
    ).toBe('https://github.com/loic-src/kanbase');
  });
});
