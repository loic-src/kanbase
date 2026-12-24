import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIntl } from '../../test/intl';
import { PasswordField } from './password-field';

describe('PasswordField', () => {
  it('hides the password at first', () => {
    renderIntl(<PasswordField label="Password" />);
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
      'password',
    );
    const toggle = screen.getByRole('button', {
      name: 'Show password',
    });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the password, then hides it again', () => {
    renderIntl(<PasswordField label="Password" />);
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));

    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text');
    const toggle = screen.getByRole('button', {
      name: 'Hide password',
    });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
      'password',
    );
  });

  it('keeps the error of a text field', () => {
    renderIntl(<PasswordField label="Password" error="Enter your password." />);
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('speaks French in French', () => {
    renderIntl(<PasswordField label="Mot de passe" />, 'fr');
    expect(
      screen.getByRole('button', { name: 'Afficher le mot de passe' }),
    ).toBeTruthy();
  });
});
