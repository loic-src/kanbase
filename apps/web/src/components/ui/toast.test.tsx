import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FailureToast, InfoToast } from './toast';

function setup() {
  const onRetry = vi.fn();
  const onClose = vi.fn();
  render(
    <FailureToast
      message="La liste n’a pas pu être ajoutée."
      retryLabel="Réessayer"
      closeLabel="Fermer"
      onRetry={onRetry}
      onClose={onClose}
    />,
  );
  return { onRetry, onClose };
}

describe('FailureToast', () => {
  it('is announced as an alert, with its message', () => {
    setup();
    expect(screen.getByRole('alert').textContent).toContain(
      'La liste n’a pas pu être ajoutée.',
    );
  });

  it('retries', () => {
    const { onRetry, onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes', () => {
    const { onRetry, onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });
});

describe('InfoToast', () => {
  it('is announced as a status, with its message and no button', () => {
    render(<InfoToast message="Cette carte n’existe plus." />);
    expect(screen.getByRole('status').textContent).toBe(
      'Cette carte n’existe plus.',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
