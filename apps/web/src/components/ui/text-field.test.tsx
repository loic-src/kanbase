import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { TextField } from './text-field';

function describedBy(input: HTMLElement): string {
  const ids = input.getAttribute('aria-describedby') ?? '';
  return ids
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
}

describe('TextField', () => {
  it('labels its input', () => {
    render(<TextField label="Email" type="email" />);
    expect(screen.getByLabelText('Email').tagName).toBe('INPUT');
  });

  it('describes the input with its hint', () => {
    render(<TextField label="Mot de passe" hint="8 caractères minimum" />);
    const input = screen.getByLabelText('Mot de passe');
    expect(describedBy(input)).toBe('8 caractères minimum');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('marks the input invalid and shows the error in place of the hint', () => {
    render(
      <TextField
        label="Nom"
        hint="Comme sur vos factures"
        error="Indiquez votre nom."
      />,
    );
    const input = screen.getByLabelText('Nom');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(input)).toBe('Indiquez votre nom.');
    expect(screen.queryByText('Comme sur vos factures')).toBeNull();
  });

  it('has no description without hint or error', () => {
    render(<TextField label="Prénom" />);
    expect(
      screen.getByLabelText('Prénom').getAttribute('aria-describedby'),
    ).toBeNull();
  });

  it('forwards its ref to the input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextField ref={ref} label="Email" />);
    expect(ref.current).toBe(screen.getByLabelText('Email'));
  });
});
