import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Segmented } from './segmented';

const options = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'HIGH', label: 'Haute' },
] as const;

describe('Segmented', () => {
  it('is a group named by its label, the current option pressed', () => {
    render(
      <Segmented
        label="Priorité"
        options={options}
        value="HIGH"
        onValueChange={() => {}}
      />,
    );
    const group = screen.getByRole('group', { name: 'Priorité' });
    const pressed = within(group)
      .getAllByRole('button')
      .map((b) => [b.textContent, b.getAttribute('aria-pressed')]);
    expect(pressed).toEqual([
      ['Toutes', 'false'],
      ['Haute', 'true'],
    ]);
  });

  it('gives the value of the option clicked', () => {
    const onValueChange = vi.fn();
    render(
      <Segmented
        label="Priorité"
        options={options}
        value="ALL"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Haute' }));
    expect(onValueChange).toHaveBeenCalledWith('HIGH');
  });

  it('greys an option that cannot be chosen', () => {
    const onValueChange = vi.fn();
    render(
      <Segmented
        label="Mode"
        options={[
          { value: 'text', label: 'Texte', disabled: true },
          { value: 'markdown', label: 'Markdown' },
        ]}
        value="markdown"
        onValueChange={onValueChange}
      />,
    );
    const text = screen.getByRole('button', { name: 'Texte' });
    expect((text as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(text);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
