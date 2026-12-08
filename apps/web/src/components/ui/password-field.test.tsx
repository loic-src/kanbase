import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { PasswordField } from './password-field';

describe('PasswordField', () => {
  it('hides the password at first', () => {
    renderIntl(<PasswordField label="Mot de passe" />);
    expect(screen.getByLabelText('Mot de passe').getAttribute('type')).toBe(
      'password',
    );
    const toggle = screen.getByRole('button', {
      name: 'Afficher le mot de passe',
    });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the password, then hides it again', () => {
    renderIntl(<PasswordField label="Mot de passe" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Afficher le mot de passe' }),
    );

    expect(screen.getByLabelText('Mot de passe').getAttribute('type')).toBe(
      'text',
    );
    const toggle = screen.getByRole('button', {
      name: 'Masquer le mot de passe',
    });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Mot de passe').getAttribute('type')).toBe(
      'password',
    );
  });

  it('keeps the error of a text field', () => {
    renderIntl(
      <PasswordField
        label="Mot de passe"
        error="Indiquez votre mot de passe."
      />,
    );
    expect(
      screen.getByLabelText('Mot de passe').getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('speaks English in English', () => {
    renderIntl(<PasswordField label="Password" />, 'en');
    expect(screen.getByRole('button', { name: 'Show password' })).toBeTruthy();
  });
});
