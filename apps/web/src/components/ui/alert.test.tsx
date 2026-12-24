import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';

describe('Alert', () => {
  it('is announced as an alert, with its text', () => {
    render(<Alert>Incorrect email or password.</Alert>);
    expect(screen.getByRole('alert').textContent).toBe(
      'Incorrect email or password.',
    );
  });

  it('has a decorative icon', () => {
    render(<Alert icon="clock">Too many attempts.</Alert>);
    const svg = screen.getByRole('alert').querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });
});
