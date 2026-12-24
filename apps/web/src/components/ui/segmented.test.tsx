import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Segmented } from './segmented';

const options = [
  { value: 'ALL', label: 'All' },
  { value: 'HIGH', label: 'High' },
] as const;

describe('Segmented', () => {
  it('is a group named by its label, the current option pressed', () => {
    render(
      <Segmented
        label="Priority"
        options={options}
        value="HIGH"
        onValueChange={() => {}}
      />,
    );
    const group = screen.getByRole('group', { name: 'Priority' });
    const pressed = within(group)
      .getAllByRole('button')
      .map((b) => [b.textContent, b.getAttribute('aria-pressed')]);
    expect(pressed).toEqual([
      ['All', 'false'],
      ['High', 'true'],
    ]);
  });

  it('gives the value of the option clicked', () => {
    const onValueChange = vi.fn();
    render(
      <Segmented
        label="Priority"
        options={options}
        value="ALL"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'High' }));
    expect(onValueChange).toHaveBeenCalledWith('HIGH');
  });
});
