import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';

describe('Alert', () => {
  it('is announced as an alert, with its text', () => {
    render(<Alert>Email ou mot de passe incorrect.</Alert>);
    expect(screen.getByRole('alert').textContent).toBe(
      'Email ou mot de passe incorrect.',
    );
  });

  it('has a decorative icon', () => {
    render(<Alert icon="clock">Trop de tentatives.</Alert>);
    const svg = screen.getByRole('alert').querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });
});
