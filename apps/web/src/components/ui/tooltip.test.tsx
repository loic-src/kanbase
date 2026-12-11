import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TooltipProvider, WithTooltip } from './tooltip';

function renderTip() {
  return render(
    <TooltipProvider>
      <WithTooltip label="Comptabilité 2026">
        <button type="button" aria-label="Comptabilité 2026">
          CO
        </button>
      </WithTooltip>
    </TooltipProvider>,
  );
}

describe('WithTooltip', () => {
  it('shows its label when the trigger takes the keyboard focus', async () => {
    renderTip();
    expect(screen.queryByText('Comptabilité 2026')).toBeNull();
    act(() => {
      screen.getByRole('button').focus();
    });
    expect((await screen.findAllByText('Comptabilité 2026'))[0]).toBeTruthy();
  });

  it('keeps the trigger named by its own label', () => {
    renderTip();
    expect(
      screen.getByRole('button', { name: 'Comptabilité 2026' }),
    ).toBeTruthy();
  });

  it('hides its label again on Escape', async () => {
    renderTip();
    act(() => {
      screen.getByRole('button').focus();
    });
    await screen.findAllByText('Comptabilité 2026');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByText('Comptabilité 2026')).toBeNull();
  });
});
