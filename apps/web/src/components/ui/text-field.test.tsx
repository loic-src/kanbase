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
    render(<TextField label="Password" hint="8 characters minimum" />);
    const input = screen.getByLabelText('Password');
    expect(describedBy(input)).toBe('8 characters minimum');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('marks the input invalid and shows the error in place of the hint', () => {
    render(
      <TextField
        label="Last name"
        hint="As on your invoices"
        error="Enter your last name."
      />,
    );
    const input = screen.getByLabelText('Last name');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(input)).toBe('Enter your last name.');
    expect(screen.queryByText('As on your invoices')).toBeNull();
  });

  it('has no description without hint or error', () => {
    render(<TextField label="First name" />);
    expect(
      screen.getByLabelText('First name').getAttribute('aria-describedby'),
    ).toBeNull();
  });

  it('forwards its ref to the input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextField ref={ref} label="Email" />);
    expect(ref.current).toBe(screen.getByLabelText('Email'));
  });
});
