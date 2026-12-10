import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { LandingPage } from './landing-page';

describe('LandingPage', () => {
  it('says what Kanbase is, the end of its title set apart', () => {
    renderIntl(<LandingPage />);
    const title = screen.getByRole('heading', { level: 1 });
    expect(title.textContent).toBe('Vos projets, une carte à la fois.');
    expect(title.querySelector('em')?.textContent).toBe('une carte à la fois.');
    expect(
      screen.getByText(/un tableau par projet, une liste par étape/),
    ).toBeTruthy();
  });

  it('leads to signing in and signing up', () => {
    renderIntl(<LandingPage />);
    const nav = screen.getByRole('banner');
    expect(
      within(nav)
        .getByRole('link', { name: 'Se connecter' })
        .getAttribute('href'),
    ).toBe('/login');
    expect(
      within(nav)
        .getByRole('link', { name: 'Créer un compte' })
        .getAttribute('href'),
    ).toBe('/signup');
  });

  it('shows a board, in the page’s language, one picture per theme', () => {
    renderIntl(<LandingPage />, 'en');
    const shots = screen.getAllByRole('img', {
      name: /^A Kanbase board/,
    });
    expect(shots.map((shot) => shot.getAttribute('src'))).toEqual([
      expect.stringContaining('board-en-light.png'),
      expect.stringContaining('board-en-dark.png'),
    ]);
  });

  it('ends with the API documentation and the source code', () => {
    renderIntl(<LandingPage />);
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('© 2026 Kanbase');
    expect(
      within(footer)
        .getByRole('link', { name: 'Documentation de l’API' })
        .getAttribute('href'),
    ).toBe('/api/docs');
    expect(
      within(footer)
        .getByRole('link', { name: /Code source sur GitHub/ })
        .getAttribute('href'),
    ).toBe('https://github.com/loicnhz/kanbase');
  });
});
