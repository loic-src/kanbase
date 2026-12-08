import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderIntl } from '../../test/intl';
import { stubMatchMedia } from '../../test/match-media';
import { AppHeader } from './app-header';

vi.mock('../../i18n/locale-provider', () => ({ useChangeLocale: vi.fn() }));

describe('AppHeader', () => {
  it('links home to the boards, next to the account menu', () => {
    stubMatchMedia(false);
    renderIntl(
      <AppHeader
        user={{
          id: 'u1',
          email: 'c@x.fr',
          firstName: 'Camille',
          lastName: 'Martin',
          createdAt: '2026-12-01T10:00:00.000Z',
        }}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Kanbase' }).getAttribute('href'),
    ).toBe('/boards');
    expect(
      screen.getByRole('button', { name: 'Compte de Camille Martin' }),
    ).toBeTruthy();
  });
});
